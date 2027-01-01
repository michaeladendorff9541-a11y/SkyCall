import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Heart, MessageCircle, Plus, Search, LogOut, MapPin, Image as ImageIcon, Check, Trash2, ExternalLink, X, ShoppingBag, Users, Pencil, LoaderCircle, CircleHelp, Store, Camera, RefreshCw, Bell, BellOff, Sun, House, Infinity as InfinityIcon, Sparkles, Star, Compass, Flower2, HandHeart, Sunrise, Orbit } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabase';
import { retailerLinks } from './retailerLinks';
const Chat = lazy(() => import('./Chat'));
const Discover = lazy(() => import('./Discover'));
import { APP_VERSION } from './version';
import { normalizeSearchTerm } from './interaction';

function readLocalSetting(key) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function writeLocalSetting(key, value) {
  try { window.localStorage.setItem(key, value); return true; } catch { return false; }
}

const UPDATE_ANNOUNCEMENT_ID = 'skycall-hearts-launch-2026-12';
const blank = { name:'', description:'', price:'', min_price:'', max_price:'', sale_percentage:20, currency_code:'INR', country_code:'IN', product_url:'', image_url:'', category:'Wishlist', store_location:'', status:'wanted' };
const countries = {
  IN: { name:'India', locale:'en-IN', currency:'INR', symbol:'₹', fractionDigits:0 },
  AU: { name:'Australia', locale:'en-AU', currency:'AUD', symbol:'A$', fractionDigits:2 },
  ZA: { name:'South Africa', locale:'en-ZA', currency:'ZAR', symbol:'R', fractionDigits:2 },
};
const currencyInfo = (currencyCode) => Object.values(countries).find(({currency})=>currency===currencyCode) || countries.IN;
const money = (n, currencyCode) => {
  if (n === '' || n == null) return '';
  const {locale,currency,fractionDigits} = currencyInfo(currencyCode);
  return new Intl.NumberFormat(locale,{style:'currency',currency,maximumFractionDigits:fractionDigits}).format(Number(n));
};
const guideSteps = [
  { title:'Welcome to SkyCall', text:'A cozy little space for the things you love, the things you need, and thoughtful finds to share.', icon:Heart },
  { title:'Add a lovely find', text:'Save a product by name or image, then add a photo, description, price, or shopping link.', icon:Plus },
  { title:'Set your budget', text:'Choose a country, currency, price range, and sale target. Search trusted local retailers right from each item.', icon:Search },
  { title:'Share the wishlist', text:'Invite someone with a code, then update items together and mark them as bought. Sale targets are saved, but automatic sale alerts are not enabled.', icon:Users },
];

const collectibleIconByName = {
  'Everyday Sweetness': Sun, 'Favourite Hello': Sunrise, 'Little Promise': Heart,
  'Pocket Heart': Heart, 'Chosen Company': HandHeart, 'Lighter Days': Sun,
  'Soft Return': Orbit, 'Warm Place': House, 'Always Choose': Star,
  'Close at Heart': Heart, 'Quiet Wonder': Sparkles, 'Wherever We Go': Compass,
  'Favourite Wonder': Flower2, 'Home in You': House, 'My Heart Finds You': Heart,
  'One Feeling': InfinityIcon,
};
function urlBase64ToUint8Array(value) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

function HeartMark({ name, color, size = 48 }) {
  const Mark = collectibleIconByName[name] || Heart;
  return <Mark className="heart-mark" aria-hidden="true" style={{color}} size={size} strokeWidth={1.45} fill="none" />;
}

export default function App() {
  const [session,setSession] = useState(null);
  const [loading,setLoading] = useState(true);
  const [introLoopComplete,setIntroLoopComplete] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIntroLoopComplete(true), 3800);
    return () => window.clearTimeout(timer);
  }, []);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [mode,setMode] = useState('signin');
  const [authBusy,setAuthBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [wishlist,setWishlist] = useState(null);
  const [products,setProducts] = useState([]);
  const [query,setQuery] = useState('');
  const [shopQuery,setShopQuery] = useState('');
  const [lensPhoto,setLensPhoto] = useState(null);
  const [lensPreview,setLensPreview] = useState('');
  const [lensError,setLensError] = useState('');
  const lensInputRef = useRef(null);
  const [filter,setFilter] = useState('all');
  const [showForm,setShowForm] = useState(false);
  const [editing,setEditing] = useState(null);
  const [form,setForm] = useState(blank);
  const [saving,setSaving] = useState(false);
  const [quickAdding,setQuickAdding] = useState('');
  const [invite,setInvite] = useState('');
  const [inviteBusy,setInviteBusy] = useState(false);
  const [inviteCode,setInviteCode] = useState('');
  const [country,setCountry] = useState(() => readLocalSetting('skycall-country') || 'IN');
  const [guideOpen,setGuideOpen] = useState(false);
  const [guideStep,setGuideStep] = useState(0);
  const [firstGuide,setFirstGuide] = useState(false);
  const [cozyIntroOpen,setCozyIntroOpen] = useState(false);
  const [hearts,setHearts] = useState([]);
  const [incomingHearts,setIncomingHearts] = useState([]);
  const [collaborators,setCollaborators] = useState([]);
  const [heartRecipient,setHeartRecipient] = useState({});
  const [heartBusy,setHeartBusy] = useState('');
  const [heartNotice,setHeartNotice] = useState('');
  const [updateAnnouncementOpen,setUpdateAnnouncementOpen] = useState(false);
  const [updateBusy,setUpdateBusy] = useState(false);
  const [showAppManager,setShowAppManager] = useState(false);
  const [updateAvailable,setUpdateAvailable] = useState(false);
  const [installAvailable,setInstallAvailable] = useState(false);
  const [isInstalled,setIsInstalled] = useState(() => Capacitor.isNativePlatform() || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
  const [updateStatus,setUpdateStatus] = useState('');
  const [pushEnabled,setPushEnabled] = useState(false);
  const [pushBusy,setPushBusy] = useState(false);
  const [pushStatus,setPushStatus] = useState('');
  const [pushPublicKey,setPushPublicKey] = useState('');
  const [showChat,setShowChat] = useState(false);
  const [showDiscover,setShowDiscover] = useState(false);
  const [showAbout,setShowAbout] = useState(false);
  const [profile,setProfile] = useState({display_name:'',status:'',avatar_path:null,avatar_url:''});
  const [profileOpen,setProfileOpen] = useState(false);
  const [profileName,setProfileName] = useState('');
  const [profileStatus,setProfileStatus] = useState('');
  const [profilePhoto,setProfilePhoto] = useState(null);
  const [profilePreview,setProfilePreview] = useState('');
  const [profileBusy,setProfileBusy] = useState(false);
  const profilePhotoRef = useRef(null);

  useEffect(() => {
    const onUpdate = () => { setUpdateAvailable(true); setUpdateStatus('A new version is ready to install.'); };
    const onInstallPrompt = () => setInstallAvailable(true);
    const onInstalled = () => { setIsInstalled(true); setInstallAvailable(false); setUpdateStatus('SkyCall has been added to your home screen.'); };
    window.addEventListener('skycall-update-available', onUpdate);
    window.addEventListener('skycall-install-available', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('skycall-update-available', onUpdate);
      window.removeEventListener('skycall-install-available', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!showAppManager || !session?.user?.id) return;
    let active = true;
    (async () => {
      if (Capacitor.isNativePlatform()) {
        if (active) {
          setPushEnabled(false);
          setPushStatus('Native notifications will be added separately. Browser notifications remain available on the website and installed PWA.');
        }
        return;
      }
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (active) setPushStatus('Push notifications are not supported by this browser.');
        return;
      }
      try {
        const { data, error } = await supabase.functions.invoke('skycall-push', { body: { action: 'public_key' } });
        if (error) throw error;
        if (!data?.publicKey) throw new Error('The push service is not configured yet.');
        if (!active) return;
        setPushPublicKey(data.publicKey);
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const { data: saved, error: savedError } = await supabase.from('skycall_push_subscriptions')
            .select('id').eq('user_id', session.user.id).eq('endpoint', subscription.endpoint).maybeSingle();
          if (savedError) throw savedError;
          if (active) setPushEnabled(Boolean(saved));
        } else if (active) setPushEnabled(false);
        if (active) setPushStatus('Notifications are optional. You can turn them off at any time.');
      } catch (error) {
        if (active) setPushStatus(error.message || 'Push notifications need to be configured on the server first.');
      }
    })();
    return () => { active = false; };
  }, [showAppManager, session?.user?.id]);


  function changeCountry(event) {
    const selected = event.target.value;
    setCountry(selected);
    writeLocalSetting('skycall-country', selected);
  }

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured) { setLoading(false); return () => { active = false; }; }

    // Never leave the launch screen stuck forever if browser storage or the
    // auth session lock takes too long to respond on a device.
    const authBootTimeout = window.setTimeout(() => {
      if (!active) return;
      setNotice('Sign-in is taking longer than expected. You can continue to the sign-in screen; SkyCall will still restore your session if it becomes available.');
      setLoading(false);
    }, 10000);

    supabase.auth.getSession()
      .then(({data,error}) => {
        if (!active) return;
        window.clearTimeout(authBootTimeout);
        setNotice(error ? error.message : '');
        setSession(data?.session ?? null);
        setLoading(false);
      })
      .catch(error => {
        if (!active) return;
        window.clearTimeout(authBootTimeout);
        setNotice(error instanceof Error ? error.message : 'Could not restore your sign-in session. Please try again.');
        setLoading(false);
      });

    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => {
      if (!active) return;
      setSession(s);
      setLoading(false);
    });
    return () => {
      active = false;
      window.clearTimeout(authBootTimeout);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => { if (session) { loadWishlist(); loadProfile(); } else { setWishlist(null); setProducts([]); setUpdateAnnouncementOpen(false); setProfile({display_name:'',status:'',avatar_path:null,avatar_url:''}); } }, [session]);

  useEffect(() => {
    if (!profilePhoto) { setProfilePreview(''); return; }
    const url=URL.createObjectURL(profilePhoto);
    setProfilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [profilePhoto]);

  async function loadProfile() {
    if (!session?.user?.id || !supabase) return;
    try {
      let {data,error}=await supabase.from('skycall_profiles').select('user_id,display_name,status,avatar_path').eq('user_id',session.user.id).maybeSingle();
      if (error) throw error;
      if (!data) {
        const {data:created,error:createError}=await supabase.from('skycall_profiles').upsert({user_id:session.user.id,display_name:''}).select('user_id,display_name,status,avatar_path').single();
        if (createError) throw createError;
        data=created;
      }
      let avatarUrl='';
      if (data.avatar_path) {
        const {data:signed,error:signedError}=await supabase.storage.from('skycall-avatars').createSignedUrl(data.avatar_path,3600);
        if (signedError) throw signedError;
        avatarUrl=signed?.signedUrl||'';
      }
      setProfile({...data,avatar_url:avatarUrl});
      setProfileName(data.display_name||'');
      setProfileStatus(data.status||'');
    } catch(error) {
      setNotice('Could not load your profile: '+(error.message||'Please try again.'));
    }
  }

  function chooseProfilePhoto(event) {
    const file=event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { setNotice('Choose a JPG, PNG, or WebP image.'); event.target.value=''; return; }
    if (file.size>3*1024*1024) { setNotice('Choose a profile picture smaller than 3 MB.'); event.target.value=''; return; }
    setProfilePhoto(file);
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!session?.user?.id || profileBusy) return;
    const display_name=profileName.trim();
    const status=profileStatus.trim();
    if (display_name.length>40 || status.length>100) return;
    setProfileBusy(true); setNotice('');
    try {
      let avatar_path=profile.avatar_path||null;
      if (profilePhoto) {
        const extension=profilePhoto.type==='image/png'?'png':profilePhoto.type==='image/webp'?'webp':'jpg';
        const nextPath=session.user.id+'/'+Date.now()+'.'+extension;
        const {error:uploadError}=await supabase.storage.from('skycall-avatars').upload(nextPath,profilePhoto,{contentType:profilePhoto.type,upsert:false});
        if (uploadError) throw uploadError;
        avatar_path=nextPath;
      }
      const {data,error}=await supabase.from('skycall_profiles').upsert({user_id:session.user.id,display_name,status,avatar_path}).select('user_id,display_name,status,avatar_path').single();
      if (error) throw error;
      let avatar_url='';
      if (avatar_path) {
        const {data:signed,error:signedError}=await supabase.storage.from('skycall-avatars').createSignedUrl(avatar_path,3600);
        if (signedError) throw signedError;
        avatar_url=signed?.signedUrl||'';
      }
      if (profile.avatar_path && profile.avatar_path!==avatar_path) await supabase.storage.from('skycall-avatars').remove([profile.avatar_path]);
      setProfile({...data,avatar_url});
      setProfilePhoto(null);
      if (profilePhotoRef.current) profilePhotoRef.current.value='';
      setProfileOpen(false);
      setNotice('Your profile has been updated.');
    } catch(error) {
      setNotice('Could not save your profile: '+(error.message||'Please try again.'));
    } finally { setProfileBusy(false); }
  }

  useEffect(() => {
    if (!session?.user?.id) return;
    const key = `${UPDATE_ANNOUNCEMENT_ID}-${session.user.id}`;
    setUpdateAnnouncementOpen(readLocalSetting(key) !== 'dismissed');
  }, [session?.user?.id]);

  function dismissUpdateAnnouncement() {
    if (session?.user?.id) writeLocalSetting(`${UPDATE_ANNOUNCEMENT_ID}-${session.user.id}`, 'dismissed');
    setUpdateAnnouncementOpen(false);
  }

  async function updateApp() {
    if (Capacitor.isNativePlatform()) {
      setUpdateStatus('Opening the latest SkyCall Android test APK. Android will ask you to approve the update; do not uninstall your existing app.');
      window.location.assign('https://github.com/michaeladendorff9541-a11y/SkyCall/releases/download/skycall-android-test/SkyCall-Android-Test.apk');
      return;
    }
    if (updateBusy) return;
    setUpdateBusy(true);
    setUpdateStatus('Checking for updates…');
    try {
      if (!('serviceWorker' in navigator)) {
        setUpdateStatus('Automatic updates are not supported in this browser. Refresh the website to check manually.');
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
      if (!registration) {
        setUpdateStatus('Update service is not ready yet. Refresh the website and try again.');
        return;
      }
      await registration.update();
      if (registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        setUpdateStatus('Installing the update… SkyCall will reload automatically.');
        return;
      }
      if (registration.installing) {
        setUpdateStatus('A new version is downloading. Keep SkyCall open briefly; it will refresh when ready.');
        return;
      }
      setUpdateAvailable(false);
      setUpdateStatus('SkyCall is up to date.');
    } catch (error) {
      setUpdateStatus('Could not check for an update. Check your connection and try again.');
    } finally {
      setUpdateBusy(false);
    }
  }

  async function installApp() {
    if (typeof window.__skycallInstallApp === 'function') {
      const result = await window.__skycallInstallApp();
      if (result === 'unavailable') setUpdateStatus('Use your browser menu and choose “Add to Home screen” to install SkyCall.');
    } else {
      setUpdateStatus('Open SkyCall in your browser menu and choose “Add to Home screen”.');
    }
  }

  async function enablePush() {
    if (Capacitor.isNativePlatform()) {
      setPushStatus('Native notifications will be added in a later app update. You can still enable notifications on the website or installed PWA.');
      return;
    }
    if (pushBusy) return;
    if (!pushPublicKey) { setPushStatus('The push service is not configured yet.'); return; }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isIOS && !standalone) {
      setPushStatus('On iPhone, add SkyCall to your Home Screen and open the installed app before enabling notifications.');
      return;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPushStatus('This browser does not support push notifications.');
      return;
    }
    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushStatus(permission === 'denied' ? 'Notifications are blocked in your browser settings.' : 'Notification permission was not granted.');
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(pushPublicKey)
      });
      const json = subscription.toJSON();
      const { error } = await supabase.from('skycall_push_subscriptions').upsert({
        user_id: session.user.id,
        endpoint: subscription.endpoint,
        p256dh: json.keys?.p256dh,
        auth: json.keys?.auth,
        user_agent: navigator.userAgent.slice(0, 300)
      }, { onConflict: 'endpoint' });
      if (error) {
        await subscription.unsubscribe();
        throw error;
      }
      setPushEnabled(true);
      setPushStatus('Notifications are enabled on this device.');
    } catch (error) {
      setPushStatus(error.message || 'Could not enable notifications. Please try again.');
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    if (Capacitor.isNativePlatform()) {
      setPushEnabled(false);
      setPushStatus('Native notifications are not enabled in this app build.');
      return;
    }
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription) {
        const { error } = await supabase.from('skycall_push_subscriptions')
          .delete().eq('user_id', session.user.id).eq('endpoint', subscription.endpoint);
        if (error) throw error;
        await subscription.unsubscribe();
      }
      setPushEnabled(false);
      setPushStatus('Notifications are turned off on this device.');
    } catch (error) {
      setPushStatus(error.message || 'Could not turn off notifications.');
    } finally {
      setPushBusy(false);
    }
  }

  async function signOutUser() {
    // The native app intentionally does not register the website's service
    // worker. Use getRegistration() instead of .ready so logout never waits
    // forever when there is no PWA worker (or when storage is unavailable).
    try {
      const registration = !Capacitor.isNativePlatform() && 'serviceWorker' in navigator
        ? await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)
        : null;
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription && session?.user?.id) {
        await supabase.from('skycall_push_subscriptions')
          .delete().eq('user_id', session.user.id).eq('endpoint', subscription.endpoint);
        await subscription.unsubscribe();
      }
    } catch (error) {
      console.warn('Could not clean up this device notification subscription:', error);
    }
    await supabase.auth.signOut();
  }

  useEffect(() => {
    if (!session) { setGuideOpen(false); setCozyIntroOpen(false); setLensPhoto(null); return; }
    const seen=readLocalSetting(`skycall-guide-${session.user.id}`);
    if (!seen) { setGuideStep(0); setFirstGuide(true); setGuideOpen(true); }
  }, [session]);

  function closeGuide() {
    setGuideOpen(false);
    if (session) writeLocalSetting(`skycall-guide-${session.user.id}`,'seen');
    setFirstGuide(false);
  }

  function completeGuide() {
    closeGuide();
    if (firstGuide && session) {
      const welcomeKey=`skycall-welcome-${session.user.id}`;
      if (!readLocalSetting(welcomeKey)) {
        setCozyIntroOpen(true);
        writeLocalSetting(welcomeKey,'shown');
      }
    }
  }

  function showGuide() { setFirstGuide(false); setGuideStep(0); setGuideOpen(true); }

  async function loadWishlist() {
    if (!session?.user?.id || !supabase) return;
    setLoading(true);
    setNotice('');
    try {
      const {data:memberships,error} = await supabase
        .from('wishlist_members')
        .select('wishlist_id')
        .eq('user_id',session.user.id)
        .order('created_at',{ascending:false})
        .limit(1);
      if (error) throw error;

      let activeWishlist;
      if (!memberships?.length) {
        const {data:w,error:werr} = await supabase
          .from('wishlists')
          .insert({name:'Our Wishlist',created_by:session.user.id})
          .select('id,name')
          .single();
        if (werr) throw werr;
        const {error:merr} = await supabase
          .from('wishlist_members')
          .insert({wishlist_id:w.id,user_id:session.user.id,role:'owner'});
        if (merr) throw merr;
        activeWishlist = w;
      } else {
        const wishlistId = memberships[0].wishlist_id;
        const {data:w,error:werr} = await supabase
          .from('wishlists')
          .select('id,name')
          .eq('id',wishlistId)
          .single();
        if (werr) throw werr;
        activeWishlist = w;
      }

      setWishlist(activeWishlist);
      const {data:items,error:productsError} = await supabase
        .from('products')
        .select('*')
        .eq('wishlist_id',activeWishlist.id)
        .order('created_at',{ascending:false});
      if (productsError) throw productsError;
      setProducts(items || []);
      await refreshHearts(activeWishlist.id);
    } catch (error) {
      setNotice(`SkyCall could not load your wishlist: ${error instanceof Error ? error.message : 'Please try again.'}`);
      setWishlist(null);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  async function refreshHearts(wishlistId=wishlist?.id) {
    if (!wishlistId || !supabase) return;
    try {
      const {data,error}=await supabase.rpc('get_my_skycall_hearts',{p_wishlist_id:wishlistId});
      if (error) throw error;
      setHearts(data?.hearts||[]);
      setIncomingHearts(data?.incoming||[]);
      setCollaborators(data?.collaborators||[]);
    } catch(error) {
      setHeartNotice(error instanceof Error?error.message:'Could not load SkyCall Hearts.');
    }
  }

  async function checkHeartDiscovery(product) {
    if (!product?.id) return;
    try {
      const {data,error}=await supabase.rpc('get_my_heart_discovery',{p_product_id:product.id});
      if (error) throw error;
      if (data?.won) {
        setHeartNotice('A little surprise! You found '+data.name+' — '+data.rarity+'. “'+data.note+'”');
        await refreshHearts(product.wishlist_id);
      }
    } catch(error) {
      setHeartNotice(error instanceof Error?error.message:'Your item was saved, but the heart discovery could not be checked.');
    }
  }

  async function sendHeart(heartId) {
    const recipientId=heartRecipient[heartId];
    if (!recipientId || !wishlist || heartBusy) return;
    setHeartBusy(heartId); setHeartNotice('');
    try {
      const {data:giftId,error}=await supabase.rpc('send_skycall_heart',{p_heart_id:heartId,p_recipient_id:recipientId,p_wishlist_id:wishlist.id});
      if (error) throw error;
      supabase.functions.invoke('skycall-push',{body:{action:'heart_gift',gift_id:giftId,app_path:import.meta.env.BASE_URL}}).then(({error:pushError})=>{if(pushError)console.warn('SkyCall notification could not be sent:',pushError.message);}).catch(pushError=>console.warn('SkyCall notification could not be sent:',pushError));
      setHeartNotice('Your heart is on its way. It will transfer when they accept it.');
      await refreshHearts(wishlist.id);
    } catch(error) {
      setHeartNotice(error instanceof Error?error.message:'Could not send this heart.');
    } finally { setHeartBusy(''); }
  }

  async function respondToHeart(giftId,accept) {
    if (heartBusy) return;
    setHeartBusy(giftId); setHeartNotice('');
    try {
      const {error}=await supabase.rpc('respond_skycall_heart_gift',{p_gift_id:giftId,p_accept:accept});
      if (error) throw error;
      setHeartNotice(accept?'A heart has joined your collection.':'Gift declined.');
      await refreshHearts(wishlist.id);
    } catch(error) {
      setHeartNotice(error instanceof Error?error.message:'Could not respond to this gift.');
    } finally { setHeartBusy(''); }
  }

  async function authenticate(e) {
    e.preventDefault();
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setNotice('');
    try {
      const result = mode==='signup'
        ? await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:`${window.location.origin}${import.meta.env.BASE_URL}`}})
        : await supabase.auth.signInWithPassword({email:email.trim(),password});
      if (result.error) setNotice(result.error.message);
      else if (mode==='signup' && !result.data.session) setNotice('Check your email to confirm your account, then sign in.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Sign-in failed. Check your connection and try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  function openNew() { setEditing(null); setForm({...blank,currency_code:countries[country].currency,country_code:country}); setShowForm(true); }
  async function quickAddFromShop(storeName) {
    const name=shopQuery.trim();
    if (!name || !wishlist || quickAdding) return;
    setQuickAdding(storeName);
    setNotice('');
    try {
      const {data,error}=await supabase.from('products').insert({
        ...blank,
        name,
        store_location:storeName,
        price:null,
        min_price:null,
        max_price:null,
        currency_code:countries[country].currency,
        country_code:country,
        wishlist_id:wishlist.id,
        created_by:session.user.id,
      }).select().single();
      if (error) setNotice(error.message);
      else {
        setProducts(old=>[data,...old]);
        setShopQuery('');
        await checkHeartDiscovery(data);
        setNotice(`Added “${name}” to your wishlist. You can add a photo or budget by editing it.`);
      }
    } catch (error) {
      setNotice(error instanceof Error?error.message:'Could not add this item to your wishlist.');
    } finally {
      setQuickAdding('');
    }
  }
  function openEdit(p) {
    const savedCountry=p.country_code || Object.entries(countries).find(([,item])=>item.currency===p.currency_code)?.[0] || 'IN';
    setEditing(p);
    setForm({...blank,...p,price:p.price ?? '',min_price:p.min_price ?? '',max_price:p.max_price ?? '',currency_code:p.currency_code || 'INR',country_code:savedCountry});
    setShowForm(true);
  }
  async function saveProduct(e) {
    e.preventDefault(); if (!wishlist) return;
    const minPrice=form.min_price===''?null:Number(form.min_price);
    const maxPrice=form.max_price===''?null:Number(form.max_price);
    if (minPrice!==null && maxPrice!==null && minPrice>maxPrice) {
      setNotice('The minimum price must be less than or equal to the maximum price.');
      return;
    }
    setSaving(true); setNotice('');
    const payload={...form,wishlist_id:wishlist.id,created_by:session.user.id,price:form.price===''?null:Number(form.price),min_price:minPrice,max_price:maxPrice,sale_percentage:Number(form.sale_percentage),currency_code:form.currency_code,country_code:form.country_code};
    try {
      const result=editing
        ? await supabase.from('products').update(payload).eq('id',editing.id).select().single()
        : await supabase.from('products').insert(payload).select().single();
      if (result.error) setNotice(result.error.message);
      else { setProducts(old=>editing?old.map(p=>p.id===editing.id?result.data:p):[result.data,...old]); setShowForm(false); if(!editing) await checkHeartDiscovery(result.data); }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not save this item. Please try again.');
    } finally {
      setSaving(false);
    }
  }
  async function deleteProduct(id) {
    if (productActionBusy) return;
    if (!confirm('Remove this item from the shared wishlist?')) return;
    setProductActionBusy(true);
    try {
      const {error}=await supabase.from('products').delete().eq('id',id);
      if (error) setNotice(error.message); else setProducts(old=>old.filter(p=>p.id!==id));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not remove this item. Please try again.');
    } finally {
      setProductActionBusy(false);
    }
  }
  async function toggleBought(p) {
    if (productActionBusy) return;
    setProductActionBusy(true);
    const status=p.status==='purchased'?'wanted':'purchased';
    try {
      const {data,error}=await supabase.from('products').update({status}).eq('id',p.id).select().single();
      if(error) setNotice(error.message); else setProducts(old=>old.map(x=>x.id===p.id?data:x));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not update this item. Please try again.');
    } finally {
      setProductActionBusy(false);
    }
  }
  async function joinShared(e) {
    e.preventDefault(); setInviteBusy(true); setNotice('');
    try {
      const {data,error}=await supabase.rpc('join_wishlist_with_code',{invite_code:invite.trim().toUpperCase()});
      if(error) setNotice(error.message);
      else { setNotice('You joined the shared wishlist.'); setInvite(''); await loadWishlist(); }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not join this wishlist. Check the code and try again.');
    } finally {
      setInviteBusy(false);
    }
  }
  async function makeInvite() {
    if (inviteBusy) return;
    setInviteBusy(true);
    setNotice('Creating your invite code…');
    try {
      const {data,error}=await supabase.rpc('create_wishlist_invite');
      if (error) throw error;
      if (typeof data !== 'string' || !data.trim()) throw new Error('SkyCall did not receive an invite code. Please try again.');
      setInviteCode(data.trim());
      setNotice('');
    } catch (error) {
      setNotice(error instanceof Error ? 'Invite could not be created: ' + error.message : 'Invite could not be created. Please try again.');
    } finally {
      setInviteBusy(false);
    }
  }

  async function copyInviteCode() {
    const message = 'Join my SkyCall shared wishlist with this invite code: ' + inviteCode;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(message);
      setNotice('Invite message copied. Send it to the person you want to invite.');
    } catch {
      setNotice('Copy this invite code and send it to the other person: ' + inviteCode);
    }
  }

  async function shareInviteCode() {
    const message = 'Join my SkyCall shared wishlist with this invite code: ' + inviteCode;
    if (typeof navigator.share !== 'function') {
      await copyInviteCode();
      return;
    }
    try {
      await navigator.share({ title: 'Join me on SkyCall', text: message });
      setNotice('Your SkyCall invite is ready to share.');
    } catch (error) {
      if (error?.name !== 'AbortError') setNotice('Sharing is unavailable here. Use Copy invite instead.');
    }
  }
  const normalizedQuery = normalizeSearchTerm(query);
  const visible=useMemo(()=>products.filter(p=>{
    const searchableText = normalizeSearchTerm([p.name,p.description,p.category].filter(Boolean).join(' '));
    return searchableText.includes(normalizedQuery) && (filter==='all'||p.status===filter);
  }),[products,normalizedQuery,filter]);

  useEffect(() => {
    if (!lensPhoto) { setLensPreview(''); return; }
    const previewUrl=URL.createObjectURL(lensPhoto);
    setLensPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [lensPhoto]);

  function chooseLensPhoto(event) {
    const file=event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      event.target.value='';
      setLensPhoto(null);
      setLensError('Choose an image file to search.');
      return;
    }
    if (file.size>10*1024*1024) {
      event.target.value='';
      setLensPhoto(null);
      setLensError('Choose a photo smaller than 10 MB.');
      return;
    }
    setLensError('');
    setLensPhoto(file);
  }

  async function openLensSearch() {
    if (!lensPhoto) {
      setLensError('Choose a photo first.');
      return;
    }
    setLensError('');
    if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
      try {
        if (navigator.canShare({ files: [lensPhoto] })) {
          await navigator.share({
            files: [lensPhoto],
            title: 'Search this image',
            text: 'Open this image in Google Lens to find matching products.'
          });
          return;
        }
      } catch (error) {
        if (error?.name === 'AbortError') return;
        setLensError('Could not share the photo. You can still open Google Lens and choose the photo there.');
      }
    }
    window.open('https://lens.google.com/', '_blank', 'noopener,noreferrer');
    setLensError('In Google Lens, tap the camera/upload option and select the same photo from your device. Your photo is not uploaded by SkyCall.');
  }

  function clearLensPhoto() {
    setLensPhoto(null);
    setLensError('');
    if (lensInputRef.current) lensInputRef.current.value='';
  }

  if (loading || !introLoopComplete) return <LoadingScreen />;
  if (!isSupabaseConfigured) return <Setup />;
  if (!session) return <main className="auth-shell"><div className="auth-card"><Brand/><p className="eyebrow">A SHARED LITTLE SPACE</p><h1>{mode==='signin'?'Welcome back':'Make it yours'}</h1><p className="muted">A little place for all I want.</p><form onSubmit={authenticate} className="stack"><label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label><button className="primary" disabled={authBusy}>{authBusy?<LoaderCircle className="spin"/>:null}{mode==='signin'?'Sign in':'Create account'}</button></form><p className="switch">{mode==='signin'?'New to SkyCall?':'Already have an account?'} <button className="text-button" onClick={()=>{setMode(mode==='signin'?'signup':'signin');setNotice('');}}>{mode==='signin'?'Create an account':'Sign in'}</button></p>{notice&&<p className="notice">{notice}</p>}<div className="auth-install-panel"><strong>Use SkyCall like an app</strong>{isInstalled?<p>SkyCall is installed on this device.</p>:installAvailable?<button type="button" className="secondary" onClick={installApp}>Install SkyCall</button>:<p>Android: Chrome menu ⋮ → Install app. iPhone: Safari Share → Add to Home Screen.</p>}</div><p className="fine">Private by design · Made to be shared <span>·</span> A Smitten project <span>·</span> v{APP_VERSION} <span>·</span> <button type="button" className="text-button about-text-link" onClick={()=>setShowAbout(true)}>About SkyCall</button></p></div></main>;

  return <div className="app-shell">
    <header className="topbar"><Brand/><div className="top-actions"><button className="chat-open-button" onClick={()=>setShowChat(true)} aria-label="Open SkyCall Chat"><MessageCircle size={17}/><span>Chat</span></button><button className="discover-open-button" onClick={()=>{setShowChat(false);setShowDiscover(true);}} aria-label="Open SkyCall Discover"><Compass size={17}/><span>Discover</span></button><button className="guide-button" onClick={showGuide} aria-label="Show SkyCall guide"><CircleHelp size={17}/><span>Guide</span></button><label className="country-picker"><span className="sr-only">Your country and currency</span><select aria-label="Your country and currency" value={country} onChange={changeCountry}>{Object.entries(countries).map(([code,item])=><option key={code} value={code}>{item.name} · {item.currency}</option>)}</select></label><button className="update-app-button" onClick={()=>setShowAppManager(true)} title="Installation and app updates"><RefreshCw size={15}/><span>App &amp; updates</span>{updateAvailable&&<i className="app-update-dot" aria-label="Update available"/>}</button><button className="profile-trigger" onClick={()=>setProfileOpen(true)} aria-label="Open your profile"><span className="profile-trigger-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt=""/>:<Users size={17}/>}</span><span>{profile.display_name||session.user.email?.split('@')[0]||'Your profile'}</span></button><button className="icon-button" title="Sign out" onClick={signOutUser}><LogOut size={18}/></button></div></header>
    <main className="main-content">
      <section className="welcome"><div><p className="eyebrow">YOUR SHARED SPACE</p><h1>{wishlist?.name||'Our Wishlist'}<Heart className="heading-heart" size={25}/></h1><p className="muted">A little place for all I want.</p></div><button className="invite-button" onClick={makeInvite} disabled={inviteBusy}><Users size={17}/> {inviteBusy?'Creating…':'Invite someone'}</button></section>
      {updateAnnouncementOpen&&<section className="update-announcement" role="status" aria-label="SkyCall update announcement"><div className="update-announcement-icon"><Heart size={19}/></div><div className="update-announcement-copy"><p className="eyebrow">A LITTLE SKYCall UPDATE</p><h2>SkyCall Hearts have arrived!</h2><p>Discover collectible love notes, send hearts to wishlist collaborators, and enjoy a few improvements to shared wishlists.</p></div><button className="icon-button" onClick={dismissUpdateAnnouncement} aria-label="Dismiss update announcement"><X size={18}/></button></section>}
      <section className="hearts-panel" aria-labelledby="hearts-title">
        <div className="hearts-heading"><div><p className="eyebrow">LITTLE THINGS, MEANINGFUL FEELINGS</p><h2 id="hearts-title"><Heart size={20}/> SkyCall Hearts</h2><p className="muted">Find a little love note while adding something to your wishlist.</p></div><span className="hearts-count">{hearts.length} collected</span></div>
        {heartNotice&&<p className="heart-notice" role="status">{heartNotice}<button className="text-button" onClick={()=>setHeartNotice('')} aria-label="Dismiss heart message"><X size={14}/></button></p>}
        {incomingHearts.length>0&&<div className="incoming-hearts"><h3>Hearts sent to you</h3>{incomingHearts.map(g=><article className="incoming-heart" key={g.gift_id}><HeartMark name={g.name} color={g.color} size={34}/><div><strong>{g.name}</strong><span className={"heart-rarity rarity-"+g.rarity}>{g.rarity}</span><span className="incoming-love-note">{g.note}</span></div><button className="primary" disabled={Boolean(heartBusy)} onClick={()=>respondToHeart(g.gift_id,true)}>{heartBusy===g.gift_id?'…':'Accept'}</button><button className="text-button" disabled={Boolean(heartBusy)} onClick={()=>respondToHeart(g.gift_id,false)}>Decline</button></article>)}</div>}
        {hearts.length===0?<p className="hearts-empty">Your collection is waiting for its first little heart. Add something new to your wishlist for a chance to find one.</p>:<div className="hearts-grid">{hearts.map(h=><article className="heart-item" key={h.id}><HeartMark name={h.name} color={h.color}/><strong>{h.name}</strong><span className={'heart-rarity rarity-'+h.rarity}>{h.rarity}</span><p className="heart-love-note">{h.note}</p>{collaborators.length>0&&<div className="heart-gift-controls"><select aria-label={'Choose recipient for '+h.name} value={heartRecipient[h.id]||''} onChange={e=>setHeartRecipient(old=>({...old,[h.id]:e.target.value}))}><option value="">Send to a collaborator…</option>{collaborators.map((c,i)=><option key={c.user_id} value={c.user_id}>Collaborator {i+1}</option>)}</select><button className="soft-button" disabled={!heartRecipient[h.id]||Boolean(heartBusy)} onClick={()=>sendHeart(h.id)}>{heartBusy===h.id?'Sending…':'Gift this heart'}</button></div>}</article>)}</div>}
        <p className="hearts-footnote">Your first new wishlist item each UTC day has a 20% discovery chance. If a heart appears, its rarity is random: Common 65%, Rare 23%, Epic 10%, Legendary 2%. Gifts transfer ownership only after the recipient accepts.</p>
      </section>
      {notice&&<div className="notice banner">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
      {inviteCode&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setInviteCode('')}}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="invite-title"><div className="modal-head"><div><p className="eyebrow">A LITTLE SPACE TO SHARE</p><h2 id="invite-title">Your SkyCall invite</h2></div><button className="icon-button" onClick={()=>setInviteCode('')} aria-label="Close invite"><X size={18}/></button></div><p className="muted">Send this code to the person you want to share your wishlist with.</p><p className="invite-code" aria-label="Invite code">{inviteCode}</p><div className="form-footer"><button className="secondary" type="button" onClick={copyInviteCode}>Copy invite</button><button className="primary" type="button" onClick={shareInviteCode}>Share invite</button></div></section></div>}

      <section className="shop-finder" aria-labelledby="shop-finder-title">
        <div className="shop-finder-heading">
          <div><p className="eyebrow">A LITTLE SOMETHING YOU LOVE?</p><h2 id="shop-finder-title">Find a product and save it</h2><p className="shop-finder-copy">Search by photo with Google Lens or use a simple product term at supported shops.</p></div>
          <span className="shop-country-chip">{countries[country].name} · {countries[country].currency}</span>
        </div>
        <div className="photo-search-panel">
          <div className="photo-search-form">
            <label className="photo-picker"><Camera size={19}/><span>{lensPhoto?'Choose a different photo':'Take or choose a product photo'}</span><input ref={lensInputRef} type="file" name="encoded_image" accept="image/*" capture="environment" onChange={chooseLensPhoto}/></label>
            {lensPreview&&<div className="photo-preview"><img src={lensPreview} alt="Selected product to search"/><div><strong>Photo ready</strong><span>{lensPhoto?.name}</span></div></div>}
            {lensPhoto&&<div className="photo-actions"><button className="primary" type="button" onClick={openLensSearch}><Search size={16}/> Share photo / Open Google Lens <ExternalLink size={14}/></button><button className="text-button" type="button" onClick={clearLensPhoto}>Remove photo</button></div>}
          </div>
          {lensError&&<p className="photo-error" role="alert">{lensError}</p>}
          <p className="photo-privacy">Google Lens opens in a new tab. For privacy and browser security, choose the photo again on the Google Lens page; SkyCall does not upload it directly.</p>
        </div>
        <label className="shop-search"><Search size={18}/><span className="sr-only">Product to search for at supported shops</span><input type="search" value={shopQuery} onChange={e=>setShopQuery(e.target.value)} placeholder="e.g. headphones, desk lamp, running shoes"/>{shopQuery&&<button type="button" className="shop-clear" onClick={()=>setShopQuery('')} aria-label="Clear product search"><X size={16}/></button>}</label>
        <div className="shop-grid">{retailerLinks(country,shopQuery.trim()).map(({name,href})=><article className="shop-card" key={name}>
          <div className="shop-card-title"><span className="shop-mark"><Store size={18}/></span><div><h3>{name}</h3><p>Search this shop</p></div></div>
          <div className="shop-card-actions">
            {shopQuery.trim()?<a className="shop-search-action" href={href} target="_blank" rel="noreferrer">Search <ExternalLink size={14}/></a>:<button className="shop-search-action" disabled>Search <ExternalLink size={14}/></button>}
            <button className="shop-add-action" disabled={!shopQuery.trim()||!wishlist||Boolean(quickAdding)} onClick={()=>quickAddFromShop(name)} aria-label={`Add ${shopQuery.trim()} from ${name} to wishlist`}>{quickAdding===name?<><LoaderCircle className="spin" size={14}/> Adding…</>:<><Plus size={15}/> Add to wishlist</>}</button>
          </div>
        </article>)}</div>
        <p className="shop-finder-note">Use a general term instead of an exact brand or model, such as “headphones” or “desk lamp”. Each shop searches its own listings and may show related matches. Search opens in a new tab. Add to wishlist saves the term and shop; add a photo or budget by editing the item.</p>
      </section>
      <section className="toolbar"><div className="searchbox"><Search size={17}/><input type="search" aria-label="Search wishlist" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find something lovely…"/>{query&&<button type="button" className="search-clear" onClick={()=>setQuery('')} aria-label="Clear wishlist search"><X size={15}/></button>}</div><button className="primary add-button" onClick={openNew}><Plus size={18}/> Add a product</button></section>
      <div className="filters">{[['all','Everything'],['wanted','Still wanted'],['purchased','Found & bought']].map(([v,label])=><button key={v} className={filter===v?'filter active':'filter'} onClick={()=>setFilter(v)}>{label}</button>)}</div>
      {visible.length===0?<div className="empty"><div className="empty-icon"><ShoppingBag size={25}/></div><h2>{products.length?'Nothing found':'A little room for lovely things'}</h2><p>{products.length?'Try another search or filter.':'Add the first thing to your shared wishlist.'}</p><button className="primary" onClick={openNew}><Plus size={17}/> Add a product</button></div>:<div className="product-grid">{visible.map(p=><ProductCard key={p.id} product={p} onEdit={()=>openEdit(p)} onToggle={()=>toggleBought(p)} onDelete={()=>deleteProduct(p.id)} busy={productActionBusy}/>)}</div>}
      {cozyIntroOpen&&<section className="cozy-intro"><span className="cozy-intro-icon"><Heart size={22}/></span><div><p className="eyebrow">A LITTLE NOTE</p><h2>Keep the lovely things close.</h2><p className="muted">A good idea can start small. Save it here, add the details when you’re ready, and enjoy making a little wish list together.</p></div><Heart className="cozy-decoration" size={42}/><button className="icon-button cozy-dismiss" onClick={()=>setCozyIntroOpen(false)} aria-label="Dismiss welcome note"><X size={17}/></button></section>}
      <section className="join-panel"><div><p className="eyebrow">ALREADY HAVE AN INVITE?</p><h3>Join your shared wishlist</h3><p className="muted">Enter the code shared with you to see the same list.</p></div><form onSubmit={joinShared}><input value={invite} onChange={e=>setInvite(e.target.value)} placeholder="Invite code" required/><button className="secondary" disabled={inviteBusy}>{inviteBusy?'Joining…':'Join wishlist'}</button></form></section>
      <footer>SkyCall <span>·</span> A little place for all I want. <span>·</span> <small className="app-version">v{APP_VERSION}</small> <span>·</span> <small className="company-attribution">A project by Smitten (working business name)</small> <span>·</span> <button type="button" className="text-button about-footer-link" onClick={()=>setShowAbout(true)}>About</button></footer>
    </main>
    {showAppManager&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAppManager(false)}}><section className="modal app-manager-modal" role="dialog" aria-modal="true" aria-labelledby="app-manager-title"><div className="modal-head"><div><p className="eyebrow">SKYCALL SETTINGS</p><h2 id="app-manager-title">App &amp; updates</h2></div><button className="icon-button" onClick={()=>setShowAppManager(false)} aria-label="Close app settings"><X size={18}/></button></div><div className="app-manager-section"><div className="app-manager-row"><div><strong>Installed version</strong><span>SkyCall v{APP_VERSION}</span></div><span className="app-manager-status">{isInstalled?'Installed':'Browser version'}</span></div><div className="app-manager-row"><div><strong>Updates</strong><span>{Capacitor.isNativePlatform()?'Native app updates are installed separately using a newer SkyCall APK.':updateAvailable?'A newer version is ready.':'Check for the latest SkyCall version.'}</span></div>{Capacitor.isNativePlatform()?<button className="primary" type="button" onClick={updateApp}>Download update</button>:<button className="primary" type="button" onClick={updateApp} disabled={updateBusy}>{updateBusy?'Checking…':updateAvailable?'Install update':'Check now'}</button>}</div>{updateStatus&&<p className="notice" role="status">{updateStatus}</p>}</div><div className="app-manager-section"><h3>Apps and updates</h3><div className="about-android-test"><p className="eyebrow">ANDROID TEST BUILD</p><h3>SkyCall for Android · Test APK</h3><p>This is a usable test APK for Android devices only. It is provided for hands-on testing and may still contain bugs or unfinished features. It is not an iPhone/iOS install or a final public release.</p><a className="primary about-download" href="https://github.com/michaeladendorff9541-a11y/SkyCall/releases/download/skycall-android-test/SkyCall-Android-Test.apk" target="_blank" rel="noreferrer">Download Android test APK</a><p className="about-download-note">If SkyCall is already installed, install this as an update rather than uninstalling first.</p></div></div><div className="app-manager-section"><h3>Install SkyCall</h3>{isInstalled?<p className="muted">SkyCall is already installed on this device. Open it from your home screen for the app experience.</p>:<><p className="muted">Install SkyCall on your phone for quick access from your home screen.</p>{installAvailable?<button className="primary" type="button" onClick={installApp}>Install SkyCall</button>:<div className="install-help"><strong>Android · Chrome</strong><p>Open the Chrome menu (⋮), then choose “Install app” or “Add to Home screen”.</p><strong>iPhone · Safari</strong><p>Tap Share, then choose “Add to Home Screen”. Open SkyCall from the new icon.</p></div>}</>}</div><div className="app-manager-section"><h3>Notifications</h3><p className="muted">Get a gentle alert when someone sends you a chat message, requests a connection, or sends you a SkyCall Heart. Message text is never shown in the notification.</p><button className={pushEnabled?'secondary':'primary'} type="button" onClick={pushEnabled?disablePush:enablePush} disabled={pushBusy||(!pushEnabled&&!pushPublicKey)}>{pushBusy?'Please wait…':pushEnabled?<><BellOff size={15}/> Turn off on this device</>:<><Bell size={15}/> Enable notifications</>}</button>{pushStatus&&<p className="notice" role="status">{pushStatus}</p>}</div><p className="app-manager-footnote">{Capacitor.isNativePlatform()?'Your account and cloud-saved wishlist data stay in your account during app updates. Install a newer SkyCall APK separately when one is released.':'Your account and cloud-saved wishlist data stay in your account during app updates. Keep SkyCall open while an update installs.'}</p></section></div>}
    {showAbout&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAbout(false)}}><section className="modal about-modal" role="dialog" aria-modal="true" aria-labelledby="about-title"><div className="modal-head"><div><p className="eyebrow">A LITTLE ABOUT THIS SPACE</p><h2 id="about-title">About SkyCall</h2></div><button className="icon-button" onClick={()=>setShowAbout(false)} aria-label="Close about SkyCall"><X size={18}/></button></div><p className="about-intro">SkyCall is a small shared space for wishlists, thoughtful finds, and little things worth sharing.</p><div className="about-credit"><p className="eyebrow">INTRO SOUND</p><h3>Royal Natal National Park dawn chorus</h3><p>Recorded by David Watts and provided by the British Library digital collections. The recording is shared under the Creative Commons Attribution 4.0 International licence (CC BY 4.0). SkyCall uses a short edited excerpt with a gentle fade-in and fade-out.</p><p><a href="https://commons.wikimedia.org/wiki/File:Royal_Natal_National_Park_dawn_chorus_(W1CDR0001146_BD3).ogg" target="_blank" rel="noreferrer">Original recording and source details</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0 licence</a></p></div><p className="about-version">SkyCall v{APP_VERSION} · A project by Smitten (working business name)</p></section></div>}
    {profileOpen&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setProfileOpen(false)}}><section className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title"><div className="modal-head"><div><p className="eyebrow">YOUR SKYCall IDENTITY</p><h2 id="profile-title">Your profile</h2></div><button className="icon-button" onClick={()=>setProfileOpen(false)} aria-label="Close profile"><X size={18}/></button></div><form onSubmit={saveProfile} className="profile-form"><div className="profile-photo-row"><div className="profile-photo-large">{profilePreview?<img src={profilePreview} alt="Selected profile preview"/>:profile.avatar_url&&!profilePhoto?<img src={profile.avatar_url} alt="Your current profile picture"/>:<Users size={34}/>}</div><div><label className="secondary profile-photo-button"><Camera size={15}/> Choose profile picture<input ref={profilePhotoRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseProfilePhoto}/></label><small>JPG, PNG or WebP · maximum 3 MB</small>{profilePhoto&&<button type="button" className="text-button" onClick={()=>{setProfilePhoto(null);if(profilePhotoRef.current)profilePhotoRef.current.value='';}}>Cancel new photo</button>}</div></div><label>Display name<input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={40} placeholder="What should people call you?"/></label><label>Status message<textarea value={profileStatus} onChange={e=>setProfileStatus(e.target.value)} maxLength={100} rows={3} placeholder="A little note about what you're up to…"/></label><p className="profile-hint">Your name, status and profile picture are visible only to your accepted SkyCall connections and people who share your wishlist. Profile photos are stored in private storage.</p><div className="form-footer"><button type="button" className="secondary" onClick={()=>setProfileOpen(false)}>Cancel</button><button className="primary" disabled={profileBusy}>{profileBusy?'Saving…':'Save profile'}</button></div></form></section></div>}
    {showDiscover&&<Suspense fallback={<div className="loading" role="status">Opening Discover…</div>}><Discover session={session} countryCode={country} onClose={()=>setShowDiscover(false)}/></Suspense>}
    {showChat&&<Suspense fallback={<div className="loading" role="status">Opening chat…</div>}><Chat session={session} onClose={()=>setShowChat(false)}/></Suspense>}
    {guideOpen&&<GuideModal step={guideStep} setStep={setGuideStep} onClose={closeGuide} onComplete={completeGuide}/>}
    {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false)}}><section className="modal"><div className="modal-head"><div><p className="eyebrow">{editing?'MAKE A CHANGE':'SAVE SOMETHING LOVELY'}</p><h2>{editing?'Edit product':'Add to the wishlist'}</h2></div><button className="icon-button" onClick={()=>setShowForm(false)}><X/></button></div><form onSubmit={saveProduct} className="form-grid"><label className="full">Product name *<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="What caught your eye?"/></label><label className="full">Description<textarea value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})} placeholder="A few details…"/></label><label>Country & currency<select value={form.country_code} onChange={e=>{const selected=e.target.value;setForm({...form,country_code:selected,currency_code:countries[selected].currency});setCountry(selected);writeLocalSetting('skycall-country',selected);}}>{Object.entries(countries).map(([code,item])=><option key={code} value={code}>{item.name} · {item.currency}</option>)}</select></label><label>Current price ({currencyInfo(form.currency_code).symbol})<input type="number" min="0" step={form.currency_code==='INR'?'1':'0.01'} value={form.price??''} onChange={e=>setForm({...form,price:e.target.value})} placeholder="Optional"/></label><label>Minimum price ({currencyInfo(form.currency_code).symbol})<input type="number" min="0" step={form.currency_code==='INR'?'1':'0.01'} value={form.min_price??''} onChange={e=>setForm({...form,min_price:e.target.value})} placeholder="Optional"/></label><label>Maximum price ({currencyInfo(form.currency_code).symbol})<input type="number" min="0" step={form.currency_code==='INR'?'1':'0.01'} value={form.max_price??''} onChange={e=>setForm({...form,max_price:e.target.value})} placeholder="Optional"/></label><label>Sale target (%)<input type="number" min="1" max="100" step="1" value={form.sale_percentage??20} onChange={e=>setForm({...form,sale_percentage:e.target.value})} required/></label><p className="form-hint full">Saved with this item. Automatic price monitoring and push alerts aren’t available in the free version.</p><label>Category<input value={form.category||''} onChange={e=>setForm({...form,category:e.target.value})} placeholder="Fashion, home…"/></label><label className="full">Product image URL<input type="url" value={form.image_url||''} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://…"/></label><label className="full">Shopping link<input type="url" value={form.product_url||''} onChange={e=>setForm({...form,product_url:e.target.value})} placeholder="https://…"/></label><label className="full">Store / location<input value={form.store_location||''} onChange={e=>setForm({...form,store_location:e.target.value})} placeholder={`Store name or city in ${countries[form.country_code].name}`}/></label><label>Status<select value={form.status||'wanted'} onChange={e=>setForm({...form,status:e.target.value})}><option value="wanted">Still wanted</option><option value="purchased">Bought</option></select></label><div className="form-footer full"><button type="button" className="secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary" disabled={saving}>{saving?'Saving…':'Save product'}</button></div></form></section></div>}
  </div>;
}

function ProductCard({product:p,onEdit,onToggle,onDelete,busy=false}) {
  const sellerLinks=retailerLinks(p.country_code || Object.entries(countries).find(([,item])=>item.currency===p.currency_code)?.[0] || 'IN',p.name);
  const currencyCode=p.currency_code || 'INR';
  return <article className={'product-card '+(p.status==='purchased'?'is-bought':'')}>
    <div className="product-image">{p.image_url?<img src={p.image_url} alt={p.name} loading="lazy" decoding="async" onError={e=>e.currentTarget.style.display='none'}/>:<div className="image-placeholder"><ImageIcon size={25}/></div>}<button className="round-action edit" onClick={onEdit} title="Edit"><Pencil size={15}/></button></div>
    <div className="product-info">
      <div className="card-top"><span className="category">{p.category||'Wishlist'}</span>{p.status==='purchased'&&<span className="bought"><Check size={12}/> Bought</span>}</div>
      <h3>{p.name}</h3>
      {p.description&&<p className="description">{p.description}</p>}
      {p.price!=null&&<p className="price">{money(p.price,currencyCode)}</p>}
      {(p.min_price!=null||p.max_price!=null)&&<p className="price-range">Target range: {p.min_price!=null?money(p.min_price,currencyCode):'No minimum'} – {p.max_price!=null?money(p.max_price,currencyCode):'No maximum'}</p>}
      <div className="product-meta">{p.store_location&&<span><MapPin size={13}/>{p.store_location}</span>}{p.product_url&&<a href={p.product_url} target="_blank" rel="noreferrer">View item <ExternalLink size={12}/></a>}</div>
      <div className="retailer-links"><span>Search trusted retailers</span>{sellerLinks.map(({name,href})=><a key={name} href={href} target="_blank" rel="noreferrer">{name}<ExternalLink size={11}/></a>)}</div>
      {p.sale_percentage!=null&&<p className="sale-target">Sale target: {p.sale_percentage}% off <span>· alerts not active</span></p>}
      <div className="card-actions"><button className="soft-button" onClick={onToggle} disabled={busy}>{p.status==='purchased'?'Still want it':'Mark as bought'}</button><button className="icon-button subtle" onClick={onDelete} title="Delete" aria-label={"Remove "+p.name} disabled={busy}><Trash2 size={16}/></button></div>
    </div>
  </article>;
}

function LoadingScreen() {
  const audioRef = useRef(null);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    let disposed = false;
    let finished = false;
    const stopBirdsong = () => {
      if (finished) return;
      finished = true;
      audio.pause();
      audio.currentTime = 0;
      document.removeEventListener('pointerdown', startBirdsong);
    };
    const startBirdsong = () => {
      if (disposed || finished) return;
      const playback = audio.play();
      if (playback && typeof playback.catch === 'function') playback.catch(() => {});
    };
    audio.volume = 0.14;
    audio.loop = false;
    audio.addEventListener('ended', stopBirdsong, { once: true });
    const stopTimer = window.setTimeout(stopBirdsong, 3800);
    startBirdsong();
    document.addEventListener('pointerdown', startBirdsong, { once: true });
    return () => {
      disposed = true;
      window.clearTimeout(stopTimer);
      document.removeEventListener('pointerdown', startBirdsong);
      audio.removeEventListener('ended', stopBirdsong);
      audio.pause();
      audio.currentTime = 0;
    };
  }, []);
  return <main className="splash-screen" role="status" aria-label="SkyCall is loading">
    <audio ref={audioRef} src={`${import.meta.env.BASE_URL}audio/skycall-intro-birds.ogg`} preload="auto" aria-hidden="true" />
    <div className="splash-brand">
      <span>SkyCall</span>
      <svg viewBox="0 0 220 68" aria-hidden="true">
        <path d="M4 18 H128 C128 7 149 7 158 22 C167 7 188 9 188 24 C188 41 170 52 158 64 C146 52 128 40 128 24" />
      </svg>
    </div>
    <p>Getting your little place ready</p>
    <span className="splash-dots" aria-hidden="true"><i/><i/><i/></span>
  </main>;
}

function GuideModal({step,setStep,onClose,onComplete}) {
  const current=guideSteps[step];
  const StepIcon=current.icon;
  const lastStep=step===guideSteps.length-1;
  return <div className="guide-backdrop">
    <section className="guide-card" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <button className="icon-button guide-close" onClick={onClose} aria-label="Close guide"><X size={18}/></button>
      <div className="guide-icon"><StepIcon size={25}/></div>
      <p className="eyebrow">A QUICK LITTLE GUIDE · {step+1} OF {guideSteps.length}</p>
      <h2 id="guide-title">{current.title}</h2>
      <p className="guide-copy">{current.text}</p>
      <div className="guide-progress" aria-hidden="true">{guideSteps.map((item,index)=><span key={item.title} className={index===step?'active':''}/>)}</div>
      <div className="guide-actions">
        <button className="text-button guide-skip" onClick={onClose}>Skip</button>
        <div>
          {step>0&&<button className="secondary" onClick={()=>setStep(step-1)}>Back</button>}
          <button className="primary" onClick={()=>lastStep?onComplete():setStep(step+1)}>{lastStep?'Let’s begin':'Next'}</button>
        </div>
      </div>
    </section>
  </div>;
}

function Brand(){return <div className="brand"><span className="brand-mark"><Heart size={19} strokeWidth={1.7}/></span><span>skycall</span></div>}
function Setup(){return <main className="auth-shell"><div className="auth-card"><Brand/><p className="eyebrow">ONE LAST CONNECTION</p><h1>Connect SkyCall</h1><p className="muted">Add your Supabase project details to the local <code>.env</code> file, then restart the app.</p><p className="notice">The project code is ready. Follow the README and run the SQL setup before signing in.</p></div></main>}
