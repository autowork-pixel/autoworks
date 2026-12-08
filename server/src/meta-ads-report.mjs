import { normalizeAdPerformanceRows } from "./ad-performance.mjs";

const purchaseTypes = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"];

export function mapMetaAdsInsights(response, { accountId = null, currency = null } = {}) {
  const rows = Array.isArray(response) ? response : response?.data;
  return normalizeAdPerformanceRows((rows || []).map(row => {
    const event=purchaseTypes.find(type=>row.actions?.some(item=>item.action_type===type))||purchaseTypes.find(type=>row.action_values?.some(item=>item.action_type===type));
    return ({
    platform: "meta-ads",
    accountId: row.account_id || accountId,
    accountName: row.account_name,
    conversionEventType:event||null,
    clickAttributedPurchases:event?row.actions?.find(item=>item.action_type===event)?.['7d_click']??null:null,
    clickAttributedRevenue:event?row.action_values?.find(item=>item.action_type===event)?.['7d_click']??null:null,
    viewAttributedPurchases:event?row.actions?.find(item=>item.action_type===event)?.['1d_view']??null:null,
    viewAttributedRevenue:event?row.action_values?.find(item=>item.action_type===event)?.['1d_view']??null:null,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    adGroupId: row.adset_id,
    adGroupName: row.adset_name,
    adId: row.ad_id,
    adName: row.ad_name,
    date: row.date_start,
    currency: row.account_currency || currency,
    impressions: row.impressions,
    clicks: row.clicks,
    cost: row.spend,
    conversions: event ? row.actions?.find(item=>item.action_type===event)?.value ?? null : null,
    revenue: event ? row.action_values?.find(item=>item.action_type===event)?.value ?? null : null,
    videoStarts: Array.isArray(row.video_play_actions) ? row.video_play_actions.find(item => item.action_type === "video_view")?.value ?? null : null,
    video3sViews: Array.isArray(row.actions) ? row.actions.find(item => item.action_type === "video_view")?.value ?? null : null,
    attributionWindow: row.attribution_setting
  });}));
}

export function buildMetaAdsInsightsUrl({ graphVersion = "v24.0", adAccountId, since, until, detail = false }) {
  const account = String(adAccountId || "").replace(/^act_/, "");
  const url = new URL(`https://graph.facebook.com/${graphVersion}/act_${account}/insights`);
  url.searchParams.set("level", detail ? "ad" : "campaign");
  if (detail) url.searchParams.set("time_increment", "1");
  url.searchParams.set("fields", "account_id,account_name,account_currency,campaign_id,campaign_name,date_start,impressions,clicks,spend,actions,action_values,attribution_setting" + (detail ? ",adset_id,adset_name,ad_id,ad_name,video_play_actions" : ""));
  url.searchParams.set("time_range", JSON.stringify({ since, until }));
  url.searchParams.set("limit", "500");
  return url;
}
