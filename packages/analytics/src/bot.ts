const BOT_UA =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|linkedinbot|twitterbot|embedly|quora|pinterest|redditbot|applebot|semrush|ahrefs|petalbot|yandex|duckduck|baidu|sogou|exabot|facebot|ia_archiver|curl\/|wget\/|python-requests|httpclient|go-http-client|java\/|libwww|scrapy|headlesschrome|phantomjs|selenium/i;

export type BotVerdict = { bot: boolean; reason?: string };

/** Aggressive bot filter for analytics ingest. */
export function classifyBot(input: {
  userAgent?: string | null;
  cfBotScore?: number | null;
  eventRatePerMinute?: number;
}): BotVerdict {
  const ua = input.userAgent?.trim() ?? '';
  if (!ua) return { bot: true, reason: 'missing_ua' };
  if (BOT_UA.test(ua)) return { bot: true, reason: 'ua_pattern' };
  if (typeof input.cfBotScore === 'number' && input.cfBotScore < 30) {
    return { bot: true, reason: 'cf_bot_score' };
  }
  if ((input.eventRatePerMinute ?? 0) > 600) {
    return { bot: true, reason: 'rate' };
  }
  return { bot: false };
}
