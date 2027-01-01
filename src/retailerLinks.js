export const RETAILERS = {
  IN: ['Amazon India', 'Flipkart'],
  AU: ['Amazon Australia', 'eBay Australia', 'JB Hi-Fi'],
  ZA: ['Takealot', 'Makro', 'Amazon South Africa'],
};

export function retailerLinks(country, productName) {
  const query = String(productName ?? '').trim();
  const encoded = encodeURIComponent(query);
  const hrefs = {
    IN: [
      `https://www.amazon.in/s?k=${encoded}`,
      `https://www.flipkart.com/search?q=${encoded}`,
    ],
    AU: [
      `https://www.amazon.com.au/s?k=${encoded}`,
      `https://www.ebay.com.au/sch/i.html?_nkw=${encoded}`,
      `https://www.jbhifi.com.au/search?query=${encoded}`,
    ],
    ZA: [
      `https://www.takealot.com/all?qsearch=${encoded}`,
      `https://www.makro.co.za/search?q=${encoded}`,
      `https://www.amazon.co.za/s?k=${encoded}`,
    ],
  };
  const selectedCountry = Object.hasOwn(hrefs, country) ? country : 'IN';
  return hrefs[selectedCountry].map((href, index) => ({
    name: RETAILERS[selectedCountry][index],
    href,
  }));
}
