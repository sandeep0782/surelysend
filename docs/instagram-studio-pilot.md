# SurelySend Social Studio — Unified Login pilot

## Scope and prerequisites
Super Admin pilot. Existing posting, image and caption features are unchanged.
Meta's configuration, not the app's OAuth query string, defines permissions
and the assets authorized by the seller. The only Instagram permissions used
by this feature are instagram_basic and instagram_content_publish. Do not
grant unrelated ad accounts if the dialog permits skipping them; if Meta
requires an unrelated grant, stop and create a narrower configuration.
Your own Instagram professional account needs the appropriate app/tester
role. Other businesses may require Advanced Access, App Review, and business
or tech-provider verification. Keep the Meta app unpublished while testing.

## Build
From the project root:
```sh
(cd server && npx --no-install tsx --test tests/instagram-studio-policy.test.ts tests/instagram-studio-unified.test.ts && npm run build)
(cd frontend && npm run build)
```
The route's server page with export const instant = false stays unchanged.
Restart normally after deploying. Only use the connect button at the registered
callback origin. A local instance cannot safely create OAuth state then redirect
to a different production instance.

## Production backend environment
Set/update these entries privately in the production backend environment:
```dotenv
INSTAGRAM_APP_ID=2669031706879069
INSTAGRAM_LOGIN_CONFIG_ID=1175480978426634
INSTAGRAM_APP_SECRET=YOUR_META_APP_SECRET
INSTAGRAM_REDIRECT_URI=https://surelysend.com/admin/social-studio
INSTAGRAM_GRAPH_VERSION=v27.0
INSTAGRAM_PUBLIC_MEDIA_BASE_URL=
INSTAGRAM_UNIFIED_PUBLISH_ENABLED=false
```
Replace the placeholder with the actual Meta application secret from App Settings
> Basic. Do not share or commit the secret. Do not change the existing
WHATSAPP_TOKEN_ENCRYPTION_KEY, JWT_SECRET, WhatsApp configuration, or
GEMINI_API_KEY. The previous INSTAGRAM_PUBLISH_ENABLED flag does not activate
this Unified Login worker; the new explicit switch prevents accidental publishing.

The configuration uses the Meta app ID, not an Instagram standalone app ID.
Tokens are exchanged on graph.facebook.com and checked against the Meta app
and required scopes. The system-user token is retained without an old Instagram
refresh exchange; explicit expires_at=0 and no finite data-access expiry
are represented as no fixed expiry. A revoked token still stops working.
The owner must reauthorize expired/revoked connections. A short-lived, encrypted,
single-use account selection grant is scoped to the logged-in admin and
organization. The token, client secret and appsecret_proof never go to the
browser. If an assigned account or token debug response cannot be verified,
the connection fails closed.

## Connect
1. Use Meta's Unpublished development app with an authorized Instagram
   Business/Creator test account. Add/accept the Instagram Tester role if
   required by the dashboard.
2. Deploy the updated server and frontend to the registered callback URL.
3. Sign into SurelySend Super Admin on https://surelysend.com/admin/social-studio,
   choose the correct organization and click Connect Instagram.
4. In the official Meta login dialog authorize the intended Instagram asset.
   Verify the grant in the returned account chooser and click Connect selected
   account. To connect a further account, repeat the flow for that account.
5. Check the returned username. No publishing or ad operation occurs in
   this authorization flow.

## Public media and live test
Meta needs the generated JPEG on an anonymous public HTTPS URL. The Express
route is /api/instagram-studio/media/:key. Verify the actual external route:
a GET to BASE/probe must return HTTP 200 and image/jpeg, without login/redirect.
If the Next proxy handles binary anonymous media, its external base may be
https://surelysend.com/api/proxy/instagram-studio/media. If it does not, configure
a narrow anonymous route to that media endpoint only, never all admin APIs.
Set INSTAGRAM_PUBLIC_MEDIA_BASE_URL to the working base (without /probe).
Then explicitly set INSTAGRAM_UNIFIED_PUBLISH_ENABLED=true and restart the backend.
Create a single draft, review image and caption, and confirm a test post five
minutes in the future. The server must remain running.

## Safety and previous records
Only jobs created with the current Unified Login app/configuration are executed.
Existing standalone accounts and posts are preserved, but cannot be used to
publish via the new flow. Cancel old waiting jobs rather than automatically
moving them. If a previously published request has an uncertain outcome, verify
the feed manually. Do not duplicate it.

Pre-publication retries are bounded; once media_publish is requested, any
ambiguous result is marked uncertain and is never automatically retried.
Jobs more than 15 minutes late fail instead of posting hours late. The
configuration's no-fixed-expiry token does not mean it is non-revocable.
Disconnect removes the local encrypted authorization, not the external Meta
grant. Images and history remain in MongoDB. A real publication, App Review,
tenant authorization and retention policy must be verified before wider rollout.
