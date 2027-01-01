import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function secretKeyFromEnv(name: string, mapName: string): string {
  const direct = Deno.env.get(name);
  if (direct) return direct;
  try {
    const keys = JSON.parse(Deno.env.get(mapName) || "{}");
    return keys.default || Object.values(keys)[0] || "";
  } catch {
    return "";
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return json({ error: "Sign in is required." }, 401);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = secretKeyFromEnv("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
  const serviceKey = secretKeyFromEnv("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY") || "";
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY") || "";
  const subject = Deno.env.get("VAPID_SUBJECT") || "";

  if (!url || !anonKey || !serviceKey) return json({ error: "Push service server configuration is incomplete." }, 503);
  if (!publicKey || !privateKey || !subject) {
    return json({ error: "Web push keys have not been configured yet." }, 503);
  }

  const userClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Your sign-in session is not valid." }, 401);
  const userId = authData.user.id;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  const action = body.action;
  if (action === "public_key") return json({ publicKey });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let recipientIds: string[] = [];
  let eventId = "";

  if (action === "message") {
    eventId = String(body.message_id || "");
    if (!eventId) return json({ error: "A message id is required." }, 400);
    const { data: message, error } = await admin.from("skycall_chat_messages")
      .select("id,conversation_id,sender_id,is_temporary")
      .eq("id", eventId).maybeSingle();
    if (error) return json({ error: "Could not verify the message." }, 500);
    if (!message || message.sender_id !== userId || message.is_temporary !== true) {
      return json({ error: "This message cannot trigger a notification." }, 403);
    }
    const { data: members, error: membersError } = await admin.from("skycall_chat_members")
      .select("user_id").eq("conversation_id", message.conversation_id).neq("user_id", userId);
    if (membersError) return json({ error: "Could not find conversation recipients." }, 500);
    recipientIds = (members || []).map((row: { user_id: string }) => row.user_id);
  } else if (action === "connection_request") {
    eventId = String(body.connection_id || "");
    if (!eventId) return json({ error: "A connection id is required." }, 400);
    const { data: connection, error } = await admin.from("skycall_chat_connections")
      .select("id,requester_id,addressee_id,status")
      .eq("id", eventId).maybeSingle();
    if (error) return json({ error: "Could not verify the connection request." }, 500);
    if (!connection || connection.requester_id !== userId || connection.status !== "pending") {
      return json({ error: "This connection request cannot trigger a notification." }, 403);
    }
    recipientIds = [connection.addressee_id];
  } else if (action === "heart_gift") {
    eventId = String(body.gift_id || "");
    if (!eventId) return json({ error: "A gift id is required." }, 400);
    const { data: gift, error } = await admin.from("skycall_heart_gifts")
      .select("id,sender_id,recipient_id,status")
      .eq("id", eventId).maybeSingle();
    if (error) return json({ error: "Could not verify the Heart gift." }, 500);
    if (!gift || gift.sender_id !== userId || gift.status !== "pending") {
      return json({ error: "This Heart gift cannot trigger a notification." }, 403);
    }
    recipientIds = [gift.recipient_id];
  } else {
    return json({ error: "Unknown notification action." }, 400);
  }

  if (!recipientIds.length) return json({ sent: 0, message: "No recipients." });

  const { data: subscriptions, error: subscriptionError } = await admin.from("skycall_push_subscriptions")
    .select("id,user_id,endpoint,p256dh,auth").in("user_id", recipientIds);
  if (subscriptionError) return json({ error: "Could not load notification subscriptions." }, 500);
  if (!subscriptions?.length) return json({ sent: 0, message: "Recipients have no enabled devices." });

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
  } catch {
    return json({ error: "The web push keys are invalid." }, 503);
  }

  const appPath = typeof body.app_path === "string" && body.app_path.startsWith("/") && !body.app_path.startsWith("//")
    ? body.app_path : "/";
  const notificationByAction = action === "message"
    ? { title: "SkyCall", body: "You have a new message.", tag: "skycall-message-" + eventId }
    : action === "connection_request"
      ? { title: "SkyCall", body: "You have a new connection request.", tag: "skycall-connection-" + eventId }
      : { title: "SkyCall", body: "Someone sent you a SkyCall Heart.", tag: "skycall-heart-" + eventId };
  const payload = JSON.stringify({ ...notificationByAction, url: appPath });

  let sent = 0;
  let failed = 0;
  await Promise.all(subscriptions.map(async (row: { id: string; endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({
        endpoint: row.endpoint,
        keys: { p256dh: row.p256dh, auth: row.auth },
      }, payload);
      sent += 1;
    } catch (error) {
      failed += 1;
      const statusCode = (error as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await admin.from("skycall_push_subscriptions").delete().eq("id", row.id);
      }
    }
  }));

  return json({ sent, failed });
});
