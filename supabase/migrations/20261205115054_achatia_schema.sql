/*
# ACHATIA - Schéma complet (marketplace luxe Bénin)

1. Nouvelles tables
- `profiles` : profils utilisateurs (acheteur / vendeur / guideur), is_admin, is_pdg, statut guideur, solde portefeuille.
- `categories` : catégories avec image de couverture.
- `products` : annonces (photos, prix FCFA, catégorie, état, lieu, statut, boost, commission guideur, badge Vedette).
- `favorites` : favoris par utilisateur.
- `conversations` / `messages` : messagerie acheteur-vendeur / guideur.
- `guideur_applications` : candidatures + score examen + statut.
- `exam_questions` : questions QCM de l'examen guideur.
- `guideur_collaborations` : collaborations guideur/vendeur, commissions, suivi payé/non payé.
- `orders` : transactions (intention d'achat, paiement, confirmation de livraison).
- `reports` : signalements d'annonces/messages suspects.
- `banners` : bannières de la page d'accueil.
- `notifications` : notifications par utilisateur.
- `wallet_transactions` : historique mouvements (ventes, commissions, boosts, retraits).
- `boosts` : achats de boost (500/24h, 1000/3j, 2000/7j).
- `admin_actions` : journal des actions administrateur.

2. Sécurité
- RLS activé sur TOUTES les tables.
- Lecture publique des produits actifs, catégories et bannières (app sans/avec session).
- Écritures propriétaire-uniquement (auth.uid()).
- Admin via is_admin sur profiles.
- Wallets : lecture seule pour l'utilisateur, mouvements via fonctions SECURITY DEFINER.

3. Notes
- profiles.id = auth.uid(), rempli automatiquement par trigger à l'inscription.
- Le solde est stocké dans profiles.balance_fcfa (mis à jour uniquement par fonctions SECURITY DEFINER).
*/

-- ============ PROFILES ============
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  email text,
  full_name text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  city text DEFAULT 'Cotonou',
  role text NOT NULL DEFAULT 'acheteur' CHECK (role IN ('acheteur','vendeur','guideur')),
  avatar_url text,
  is_admin boolean NOT NULL DEFAULT false,
  is_pdg boolean NOT NULL DEFAULT false,
  guideur_status text NOT NULL DEFAULT 'aucun' CHECK (guideur_status IN ('aucun','en_cours','approuve','refuse','ambigue')),
  exam_score int,
  balance_fcfa bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ CATEGORIES ============
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  image_url text NOT NULL DEFAULT '',
  sort int NOT NULL DEFAULT 0
);

-- ============ PRODUCTS ============
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_fcfa bigint NOT NULL CHECK (price_fcfa >= 0),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  subcategory text DEFAULT '',
  condition text NOT NULL DEFAULT 'neuf' CHECK (condition IN ('neuf','occasion')),
  location text NOT NULL DEFAULT 'Cotonou',
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','sold','deleted')),
  is_pdg_product boolean NOT NULL DEFAULT false,
  is_admin_product boolean NOT NULL DEFAULT false,
  commission_fcfa bigint NOT NULL DEFAULT 0,
  boost_until timestamptz,
  boost_views bigint NOT NULL DEFAULT 0,
  boost_clicks bigint NOT NULL DEFAULT 0,
  views bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_seller ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_boost ON public.products(boost_until);

-- ============ FAVORITES ============
CREATE TABLE IF NOT EXISTS public.favorites (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

-- ============ MESSAGING ============
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  buyer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_message text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id);

-- ============ GUIDEUR ============
CREATE TABLE IF NOT EXISTS public.guideur_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  rules_accepted boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'en_cours' CHECK (status IN ('en_cours','approuve','refuse','ambigue')),
  score int,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  options jsonb NOT NULL,
  correct_index int NOT NULL,
  is_mandatory_rule boolean NOT NULL DEFAULT false,
  sort int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.guideur_collaborations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guideur_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  commission_fcfa bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','accepted','completed','paid','refused')),
  sale_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ ORDERS ============
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  guideur_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount_fcfa bigint NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','delivered','confirmed','cancelled')),
  payment_method text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ REPORTS ============
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  reason text NOT NULL,
  details text DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ BANNERS ============
CREATE TABLE IF NOT EXISTS public.banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  title text NOT NULL DEFAULT '',
  subtitle text DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  sort int NOT NULL DEFAULT 0
);

-- ============ NOTIFICATIONS ============
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text DEFAULT '',
  type text NOT NULL DEFAULT 'info',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);

-- ============ WALLET TRANSACTIONS ============
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_fcfa bigint NOT NULL,
  type text NOT NULL CHECK (type IN ('sale','commission','boost','withdrawal','order_payment','bonus')),
  label text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ BOOSTS ============
CREATE TABLE IF NOT EXISTS public.boosts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  package_type text NOT NULL CHECK (package_type IN ('24h','3j','7j')),
  amount_fcfa bigint NOT NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ ADMIN ACTIONS ============
CREATE TABLE IF NOT EXISTS public.admin_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  target_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ==================================================
-- RLS : activer sur toutes les tables
-- ==================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guideur_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guideur_collaborations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boosts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;

-- ==================================================
-- GRANTS (Data API)
-- ==================================================
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.favorites TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.conversations TO anon, authenticated;
GRANT SELECT, INSERT ON public.messages TO anon, authenticated;
GRANT SELECT, INSERT ON public.guideur_applications TO anon, authenticated;
GRANT SELECT ON public.exam_questions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.guideur_collaborations TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.orders TO anon, authenticated;
GRANT SELECT, INSERT ON public.reports TO anon, authenticated;
GRANT SELECT ON public.banners TO anon, authenticated;
GRANT SELECT, UPDATE ON public.notifications TO anon, authenticated;
GRANT SELECT ON public.wallet_transactions TO anon, authenticated;
GRANT SELECT, INSERT ON public.boosts TO anon, authenticated;
GRANT SELECT, INSERT ON public.admin_actions TO authenticated;

-- ==================================================
-- POLICIES : profiles
-- ==================================================
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
CREATE POLICY "profiles_select_public" ON public.profiles FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT
TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE
TO authenticated USING (auth.uid() = id)
WITH CHECK (auth.uid() = id AND balance_fcfa = (SELECT p.balance_fcfa FROM public.profiles p WHERE p.id = auth.uid()));

-- ==================================================
-- POLICIES : products (lecture publique des actifs)
-- ==================================================
DROP POLICY IF EXISTS "products_select_public" ON public.products;
CREATE POLICY "products_select_public" ON public.products FOR SELECT
TO anon, authenticated
USING (
  status = 'active'
  OR auth.uid() = seller_id
  OR is_pdg_product = true
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);

DROP POLICY IF EXISTS "products_insert_own" ON public.products;
CREATE POLICY "products_insert_own" ON public.products FOR INSERT
TO authenticated WITH CHECK (auth.uid() = seller_id);

DROP POLICY IF EXISTS "products_update_own" ON public.products;
CREATE POLICY "products_update_own" ON public.products FOR UPDATE
TO authenticated
USING (auth.uid() = seller_id OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true))
WITH CHECK (auth.uid() = seller_id OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true));

DROP POLICY IF EXISTS "products_delete_own" ON public.products;
CREATE POLICY "products_delete_own" ON public.products FOR DELETE
TO authenticated
USING (auth.uid() = seller_id OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true));

-- ==================================================
-- POLICIES : favorites (propres à l'utilisateur)
-- ==================================================
DROP POLICY IF EXISTS "favorites_select_own" ON public.favorites;
CREATE POLICY "favorites_select_own" ON public.favorites FOR SELECT
TO anon, authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "favorites_insert_own" ON public.favorites;
CREATE POLICY "favorites_insert_own" ON public.favorites FOR INSERT
TO anon, authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "favorites_delete_own" ON public.favorites;
CREATE POLICY "favorites_delete_own" ON public.favorites FOR DELETE
TO anon, authenticated USING (auth.uid() = user_id);

-- ==================================================
-- POLICIES : conversations / messages
-- ==================================================
DROP POLICY IF EXISTS "conversations_select_participant" ON public.conversations;
CREATE POLICY "conversations_select_participant" ON public.conversations FOR SELECT
TO anon, authenticated USING (auth.uid() = buyer_id OR auth.uid() = seller_id);
DROP POLICY IF EXISTS "conversations_insert_participant" ON public.conversations;
CREATE POLICY "conversations_insert_participant" ON public.conversations FOR INSERT
TO anon, authenticated WITH CHECK (auth.uid() = buyer_id);
DROP POLICY IF EXISTS "conversations_update_participant" ON public.conversations;
CREATE POLICY "conversations_update_participant" ON public.conversations FOR UPDATE
TO anon, authenticated USING (auth.uid() = buyer_id OR auth.uid() = seller_id)
WITH CHECK (auth.uid() = buyer_id OR auth.uid() = seller_id);

DROP POLICY IF EXISTS "messages_select_participant" ON public.messages;
CREATE POLICY "messages_select_participant" ON public.messages FOR SELECT
TO anon, authenticated USING (
  EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid()))
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);
DROP POLICY IF EXISTS "messages_insert_participant" ON public.messages;
CREATE POLICY "messages_insert_participant" ON public.messages FOR INSERT
TO anon, authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid()))
);

-- ==================================================
-- POLICIES : guideur
-- ==================================================
DROP POLICY IF EXISTS "applications_select_policy" ON public.guideur_applications;
CREATE POLICY "applications_select_policy" ON public.guideur_applications FOR SELECT
TO anon, authenticated USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);
DROP POLICY IF EXISTS "applications_insert_own" ON public.guideur_applications;
CREATE POLICY "applications_insert_own" ON public.guideur_applications FOR INSERT
TO anon, authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "applications_update_admin" ON public.guideur_applications;
CREATE POLICY "applications_update_admin" ON public.guideur_applications FOR UPDATE
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
) WITH CHECK (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);

DROP POLICY IF EXISTS "exam_select_public" ON public.exam_questions;
CREATE POLICY "exam_select_public" ON public.exam_questions FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "collab_select_policy" ON public.guideur_collaborations;
CREATE POLICY "collab_select_policy" ON public.guideur_collaborations FOR SELECT
TO anon, authenticated USING (
  auth.uid() = guideur_id OR auth.uid() = seller_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
  OR EXISTS (SELECT 1 FROM public.products pr WHERE pr.id = product_id AND pr.status = 'active')
);
DROP POLICY IF EXISTS "collab_insert_policy" ON public.guideur_collaborations;
CREATE POLICY "collab_insert_policy" ON public.guideur_collaborations FOR INSERT
TO authenticated WITH CHECK (auth.uid() = guideur_id);
DROP POLICY IF EXISTS "collab_update_policy" ON public.guideur_collaborations;
CREATE POLICY "collab_update_policy" ON public.guideur_collaborations FOR UPDATE
TO authenticated USING (
  auth.uid() = guideur_id OR auth.uid() = seller_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
) WITH CHECK (true);

-- ==================================================
-- POLICIES : orders (acheteur, vendeur, guideur impliqué)
-- ==================================================
DROP POLICY IF EXISTS "orders_select_party" ON public.orders;
CREATE POLICY "orders_select_party" ON public.orders FOR SELECT
TO anon, authenticated USING (
  auth.uid() = buyer_id OR auth.uid() = seller_id OR auth.uid() = guideur_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);
DROP POLICY IF EXISTS "orders_insert_buyer" ON public.orders;
CREATE POLICY "orders_insert_buyer" ON public.orders FOR INSERT
TO authenticated WITH CHECK (auth.uid() = buyer_id);
DROP POLICY IF EXISTS "orders_update_party" ON public.orders;
CREATE POLICY "orders_update_party" ON public.orders FOR UPDATE
TO authenticated USING (
  auth.uid() = buyer_id OR auth.uid() = seller_id OR auth.uid() = guideur_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
) WITH CHECK (true);

-- ==================================================
-- POLICIES : reports
-- ==================================================
DROP POLICY IF EXISTS "reports_select_policy" ON public.reports;
CREATE POLICY "reports_select_policy" ON public.reports FOR SELECT
TO authenticated USING (
  auth.uid() = reporter_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);
DROP POLICY IF EXISTS "reports_insert_any" ON public.reports;
CREATE POLICY "reports_insert_any" ON public.reports FOR INSERT
TO anon, authenticated WITH CHECK (auth.uid() = reporter_id);
DROP POLICY IF EXISTS "reports_update_admin" ON public.reports;
CREATE POLICY "reports_update_admin" ON public.reports FOR UPDATE
TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true))
WITH CHECK (true);

-- ==================================================
-- POLICIES : banners / categories / exam (lecture publique, admin écrit)
-- ==================================================
DROP POLICY IF EXISTS "banners_select_public" ON public.banners;
CREATE POLICY "banners_select_public" ON public.banners FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "categories_select_public" ON public.categories;
CREATE POLICY "categories_select_public" ON public.categories FOR SELECT
TO anon, authenticated USING (true);

-- ==================================================
-- POLICIES : notifications (propres)
-- ==================================================
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ==================================================
-- POLICIES : wallet_transactions (lecture seule propre)
-- ==================================================
DROP POLICY IF EXISTS "wallet_tx_select_own" ON public.wallet_transactions;
CREATE POLICY "wallet_tx_select_own" ON public.wallet_transactions FOR SELECT
TO authenticated USING (auth.uid() = user_id);

-- ==================================================
-- POLICIES : boosts
-- ==================================================
DROP POLICY IF EXISTS "boosts_select_policy" ON public.boosts;
CREATE POLICY "boosts_select_policy" ON public.boosts FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "boosts_insert_own" ON public.boosts;
CREATE POLICY "boosts_insert_own" ON public.boosts FOR INSERT
TO authenticated WITH CHECK (auth.uid() = seller_id);

-- ==================================================
-- POLICIES : admin_actions (admin uniquement)
-- ==================================================
DROP POLICY IF EXISTS "admin_actions_select_admin" ON public.admin_actions;
CREATE POLICY "admin_actions_select_admin" ON public.admin_actions FOR SELECT
TO authenticated USING (
  auth.uid() = admin_id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true)
);
DROP POLICY IF EXISTS "admin_actions_insert_admin" ON public.admin_actions;
CREATE POLICY "admin_actions_insert_admin" ON public.admin_actions FOR INSERT
TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin = true));
