# ZIPER Admin setup

## Supabase project
- Project: \`ziper-store\`
- Project ref: \`eiesenblshxljugtojqu\`
- Region: Mumbai (ap-south-1)
- Public connection settings are in \`supabase-config.js\`. The publishable key is intended for browser use. Never add a service-role or secret key to this repository.

## Create the first administrator
1. Open Supabase Dashboard → Authentication → Users.
2. Add a user with the email address you will use to sign in at \`/admin.html\`. Set a strong password.
3. Copy that user's UUID from the Users list.
4. Open SQL Editor and run the following, replacing the UUID with the actual user UUID:

\`\`\`sql
insert into public.admin_users (user_id, role)
values ('PASTE-AUTH-USER-UUID-HERE', 'owner');
\`\`\`

Only users listed in \`public.admin_users\` can use the admin dashboard. Never make the admin table publicly writable.

## Admin URL
After GitHub Pages publishes the commit, open:
\`https://nextbluestar-sys.github.io/ziper-store/admin.html\`

## Current modules
- Products: SKU, descriptions, category, audience, collection, product photos, sizes, colours, price, MRP, stock, publish/featured flags.
- Categories: audience, image, order and visibility.
- Banners: Regular/GEN-Z/men/women/offers placement, upload, schedule, link and visibility.
- Promotions: percentage/fixed discount, code, minimum order, usage limit and schedule.
- Store settings: public store name, contact, shipping, about and footer text.

## Important
The database is secured with Row Level Security. Product/banner image uploads use the public \`store-media\` bucket; only authenticated admin users can upload, replace or delete media. Product and banner changes are currently stored in Supabase; storefront pages still need the next integration step to read these live records instead of their existing hard-coded demo catalogue.
