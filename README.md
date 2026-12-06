# GIGSFLIX

## Secure administrator access and visitor analytics

1. Run the complete `supabase_setup.sql` script in the Supabase Dashboard SQL Editor. It enables anonymous, session-only usage events, locks movie and storage changes to authorized administrators, and enables live analytics updates.
2. In Supabase Dashboard, open **Authentication → Users** and create the administrator account you want to use on the site.
3. Add that user's email to the administrator allowlist in the SQL Editor:

   ```sql
   insert into public.gigsflix_admin_users (user_id)
   select id
   from auth.users
   where lower(email) = lower('YOUR_ADMIN_EMAIL')
   on conflict do nothing;
   ```

4. Open **Administrator Access** on the site and sign in with that Supabase Auth email and password.

The analytics dashboard shows anonymous per-tab sessions, recent activity, and full-movie playback starts (previews are not counted). A session identifier is kept in `sessionStorage`; analytics records do not store names or IP addresses. Active visitors are sessions with activity in the last two minutes. Event history remains in Supabase until you remove it; to delete events older than 90 days, run:

```sql
delete from public.visitor_analytics_events
where created_at < now() - interval '90 days';
```

## Offline movie downloads

Run the updated `supabase_setup.sql` to add the `allow_offline_downloads` movie field. Offline downloads are disabled by default; the administrator must explicitly enable them per title only when its distribution rights permit offline copies. Viewers can then save supported MP4 and WebM movies from the catalog to the browser's site storage and play them from **My Offline Downloads** without an internet connection. The app shell is cached by the service worker after the site is first opened online. Downloads are private to the current browser on the current device; they do not appear in the device's Downloads or Files folders and are not shared across browsers or devices. Browser storage can be cleared by device settings, so keep the site installed/opened and do not clear its stored data. Viewers can remove individual downloads or clear all of them from the offline library. Adaptive HLS streams and sources that require authentication are not supported. Disabling offline downloads for a title prevents new downloads but does not remotely erase copies already stored on viewers' devices.

## My List and playback progress

Viewers can save titles to **My List**, use **Surprise Me** to start a random playable movie, and continue a movie from its last saved position. Watchlist entries and playback progress are stored only in that browser on that device; they are not synced to an account or uploaded to Supabase. The player offers **Start over**, previews do not affect saved playback progress, and completed movies are removed from **Continue Watching**. The player shows a quality selector for each title: HLS master playlists expose their available resolutions, and admins can add direct 360p, 480p, 720p, and 1080p MP4/WebM links when publishing. Titles with only one source show that no alternate quality is available. Switching variants keeps the current playback position. **Picture Boost** applies a gentle, reversible brightness, contrast, and color adjustment; it does not restore detail missing from the source. **Clear Sound** provides a gentle, reversible playback EQ and volume smoother for sources that allow browser audio processing; unsupported sources keep their original audio, and the effect cannot restore detail missing from the source. Rerun `supabase_setup.sql` to add the `video_qualities` field to an existing database; single-source MP4s remain one quality.

## Featured carousel and browsing rows

The home page presents series and animations in horizontally scrolling rows and movies in an individual-card grid, followed by the featured trailer carousel. The header search matches all query words across titles, genres, descriptions, series, episodes, and categories; it supports partial words and punctuation/diacritics and ranks title matches first. Results appear in a dedicated section. **Continue Watching** appears below when playback progress is available. **Play 30s Preview** starts the first 30 seconds of the selected movie on demand; it is a movie preview, not a separate studio trailer. Previews are muted in the featured trailer area, stop at 30 seconds, and do not affect saved playback progress.

## Featured movie assets

Whistle (2025), Saint Catherine, Until Dawn, and Evil Dead Burn (2026) are included in the Movies catalog. Their MP4 files use Git LFS and are streamed from the repository's public media endpoint; poster images are stored alongside them. Install Git LFS before cloning or pulling the repository to retrieve the source video files. Offline downloads for these entries remain disabled by default.