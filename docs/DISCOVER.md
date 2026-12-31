# Discover and the contributor rewards

The page `/discover`: open jobs, companies, talent, career posts and TikTok videos in one list. Written 26 December 2026.

## Where things are

| Part | File |
|---|---|
| Tables, rules and permissions | `database/supabase/16_discover.sql` |
| Page | `ui/discover.tsx` (list and cards), `ui/discover-share.tsx` (share, write, interests), `ui/tiktok.tsx` (player), `css/discover.css` |
| Data and order | `ui/discover-data.ts`, `ui/discover-rank.ts` |
| Dashboard and admin screens | `ui/community.tsx`, opened from `js/ghj-dashboards.js` |
| Video of a Premium talent profile | `database/supabase/20_talent_video.sql`, `ui/talent-video.tsx`, `tests/db/talent-video.test.mjs`, `tests/e2e/talent-video.test.mjs` |
| Short TikTok links | `supabase/functions/tiktok-link` |
| Tests | `tests/db/discover*.test.mjs`, `tests/db/tiktok-link.test.mjs`, `tests/e2e/discover.test.mjs` |

Jobs, companies and talent are the site's own lists: nothing is copied, and an expired job is never shown. Only posts are new.

## TikTok

- The only video provider. We store the link, the video number and the maker's TikTok name. No video is uploaded, copied, converted or stored.
- The player is TikTok's own (`https://www.tiktok.com/player/v1/<number>`). It loads by itself when its card comes near the screen (at most 75% of a screen away), shows the video's picture, and never plays or makes a sound before a press. One plays at a time; it pauses when it leaves the screen, and the player is removed when it is 1.5 screens away. The box keeps its size, so nothing moves. On a slow connection it stays while it loads.
- The player sends `onPlayerReady` only after the video is played (seen 26 December 2026). Before that it shows the cover picture, so the waiting text goes when the frame has loaded.
- Automatic loading uses more of TikTok's limit than play-on-press did. When the limit is reached, no other card asks for 10 minutes unless a person presses "Try again"; every card keeps "Open on TikTok". With the browser's data saver on, a card shows a play button and loads nothing before the press.
- TikTok's oEmbed answer has no cover picture (tried 27 December 2026), so the picture can only come from the player.
- TikTok counts player use per website address (developers.tiktok.com/doc/embed-player). `localhost` is shared by developers everywhere and was refused, while gamhubjobs.com was accepted. Then the player sends `onPlayerError` 2005 `TOO_MANY_REQUESTS` (seen 26 December 2026) and the page says so. The video can still be sent, and an administrator can watch it on TikTok and tick the box. oEmbed sent no picture or title at that moment, so neither is shown.
- The address of the player is built from the checked number. HTML from people is never used.
- TikTok has no free way to ask whether a video exists: its oEmbed service also answers for numbers that do not exist (tried 26 December 2026). So an administrator must have seen the video in the player, or confirm that they watched it on TikTok, before Approve works.
- A video that is deleted later shows "not available". Visitors can report it. Nothing checks old videos automatically.

## Order of the list

Points for: chosen fields, topics, place and job type; the person's talent profile; what they save, follow and apply for; new items; jobs that close soon; featured or paid listings (a little). The reason is written on the card. No AI service, no outside data. Only items that were not hidden are used.

## Reward

- 10 unique videos, verified and approved = 1 free talent listing credit; 20 = 2, and so on. The database counts and gives the credit in the same step as the approval.
- Unique for the whole site: one video number can be waiting or approved once. A second one is kept as "duplicate" and never counts.
- A credit is for one named milestone of one person, so it cannot be given twice, also when two administrators approve at the same moment.
- A credit gives the Standard talent plan (30 days) unless an administrator chooses another plan for new credits.
- Using it: the database checks and locks the credit and the profile together. If anything fails, the credit stays.
- An administrator's own videos can be shared but do not count when they approve them themselves.
- "Do not count for a reward" lowers the count. Credits already given are not taken back by themselves: an administrator decides under Contributors, with a reason, and it stays in the history.

## Video of a Premium talent profile (31 December 2026)

- One link, one row in `discover_posts` (kind `talent_video`, `talent_id`, no `author_id`). The profile page and Discover read the same row, so they cannot differ. Without an author it can never count for a reward, a limit or a contributor number.
- Shown only while the profile is approved, public and on a running Premium plan (`ghj_private.talent_video_on`). When Premium ends the row stays and both places hide it; after renewal both show it again.
- An administrator reviews it like every video. At most one shown and one waiting per profile: a replacement waits while the present video stays, and approving it retires the old one.
- The same TikTok video may also be shared by the community. Both cards stay, and the community card links to the profile; its reward is not changed.
- "Talent Showcase" is a category that people cannot choose.

## Later, not built

Following contributors, several countries (nothing in the list is tied to one country, but there is no country choice yet), prices for sponsored posts (the label, the dates and the approval exist).

Both text boxes (video and post) have "Answer a few questions to generate": kinds `discover-video` and `discover-post` in `js/ghj-guided.js`. The helper opens inside the `<dialog>` window, because such a window lies above the rest of the page.
