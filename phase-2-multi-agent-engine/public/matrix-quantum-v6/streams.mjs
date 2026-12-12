// Quantum V6 revenue-map categories are examples, not live accounts or earnings.
// This module makes no network requests and never attempts execution.
export const revenueStreams = Object.freeze([
  {id:'products',name:'Digital Products',group:'Products',description:'Downloadable guides, templates, planners and premium files.',platforms:['Payhip','Gumroad','Etsy']},
  {id:'apps',name:'Apps & Software',group:'Products',description:'Licenses, paid features, mobile applications and hosted tools.',platforms:['Google Play','App Store','Web Apps']},
  {id:'subscriptions',name:'Subscriptions',group:'Recurring',description:'Recurring membership access, premium content and software plans.',platforms:['Patreon','Memberful','Stripe']},
  {id:'courses',name:'Courses & Training',group:'Products',description:'Classes, recorded instruction and paid learning libraries.',platforms:['Udemy','Teachable','Thinkific']},
  {id:'affiliate',name:'Affiliate Income',group:'Marketing',description:'Disclosed referral commissions on qualifying purchases.',platforms:['Amazon Associates','Impact','Awin']},
  {id:'video',name:'Video Monetization',group:'Media',description:'Creator earnings, sponsorships and video licensing where eligible.',platforms:['YouTube','TikTok','Facebook']},
  {id:'social',name:'Social Content',group:'Media',description:'Sponsored posts, creator services and social commerce.',platforms:['Instagram','Pinterest','Threads']},
  {id:'pod',name:'Print on Demand',group:'Products',description:'Merchandise using fulfillment partners without owning inventory.',platforms:['Printful','Printify','Redbubble']},
  {id:'commerce',name:'E-Commerce',group:'Products',description:'Physical products, resale, marketplace listings and storefronts.',platforms:['Shopify','eBay','Etsy Store']},
  {id:'services',name:'Freelance Services',group:'Services',description:'Client-delivered creative, technical and administrative services.',platforms:['Upwork','Fiverr','Contra']},
  {id:'consulting',name:'Consulting',group:'Services',description:'Strategy calls, audits, implementation and professional advice.',platforms:['Calendly','Zoom','Stripe Checkout']},
  {id:'ads',name:'Website Advertising',group:'Media',description:'Advertising placements on qualifying owned websites.',platforms:['AdSense','Mediavine','Raptive']},
  {id:'licensing',name:'Content Licensing',group:'Media',description:'License original stock footage, photographs, music or designs.',platforms:['Adobe Stock','Pond5','Shutterstock']},
  {id:'newsletters',name:'Paid Newsletters',group:'Recurring',description:'Reader subscriptions and sponsored email publications.',platforms:['Substack','beehiiv','Kit']},
  {id:'communities',name:'Paid Communities',group:'Recurring',description:'Memberships, exclusive discussions and community experiences.',platforms:['Circle','Skool','Discord']},
  {id:'publishing',name:'Books & Royalties',group:'Media',description:'Self-published books, audiobooks and royalty income.',platforms:['Kindle Direct','ACX','Spotify']},
  {id:'templates',name:'Design Templates',group:'Products',description:'Sell editable creative resources and productivity assets.',platforms:['Canva','Notion','Creative Market']},
  {id:'leads',name:'Leads & Referrals',group:'Marketing',description:'Authorized lead-generation services and partner referrals.',platforms:['Landing Pages','CRM','Referral Partners']}
]);
export const groups = Object.freeze(['All',...new Set(revenueStreams.map(s=>s.group))]);
export function validateStreams(streams=revenueStreams){
  const ids=new Set();
  return Array.isArray(streams)&&streams.length>0&&streams.every(s=>{
    if(!s.id||ids.has(s.id)||!Array.isArray(s.platforms)||s.platforms.length!==3||s.platforms.some(p=>typeof p!=='string'||!p.trim()))return false;
    ids.add(s.id);return true;
  });
}
