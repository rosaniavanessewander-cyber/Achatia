/*
# ACHATIA - Trigger profils + fonctions sécurisées (examen, paiement, retrait)

1. Trigger
- Création automatique d'un profil public.profiles à chaque inscription (trigger sur auth.users).

2. Fonctions SECURITY DEFINER (appelées via RPC depuis l'app)
- `submit_guideur_exam(answers jsonb)` : corrige l'examen, calcule le score, vérifie les règles
  obligatoires, approuve / envoie en comité (ambigue) / refuse, met à jour le statut guideur.
- `pay_for_boost(product_id, package_type)` : paiement boost 500/24h, 1000/3j, 2000/7j.
  Active le boost instantanément (sans approbation) et crédite le portefeuille PDG.
- `pay_order(order_id)` : l'acheteur paie sa commande via FedaPay (simulé) → statut "paid",
  l'argent est engagé, le PDG voit la transaction.
- `confirm_delivery(order_id)` : confirmation de réception → répartition automatique :
  PDG 7%, vendeur 93% moins la commission guideur, guideur crédité de sa commission.
- `request_withdrawal(amount, method, phone)` : retrait instantané Mobile Money
  (MTN MoMo / Moov Money) depuis le solde, sans approbation manuelle.

3. Sécurité
- Les soldes (balance_fcfa) ne sont modifiables QUE par ces fonctions : la politique UPDATE
  des profils interdit à un utilisateur de changer son solde, is_admin ou is_pdg
  (la clause WITH CHECK compare le solde, et les colonnes sensibles ne sont pas accordées en UPDATE).
- EXECUTE révoqué sur PUBLIC/anon pour chaque fonction, accordé à authenticated uniquement.

4. Notes
- Le portefeuille PDG = ligne profiles avec is_pdg = true.
*/

-- ============ TRIGGER CREATION PROFIL ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ EXAMEN GUIDEUR ============
CREATE OR REPLACE FUNCTION public.submit_guideur_exam(p_answers jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_total int;
  v_correct int := 0;
  v_mandatory_fails int := 0;
  v_score int;
  v_status text;
  v_q record;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('error', 'non_connecte');
  END IF;

  SELECT count(*) INTO v_total FROM public.exam_questions;

  FOR v_q IN SELECT * FROM public.exam_questions ORDER BY sort LOOP
    DECLARE
      v_given int;
    BEGIN
      v_given := (p_answers ->> v_q.id::text)::int;
      IF v_given = v_q.correct_index THEN
        v_correct := v_correct + 1;
      ELSIF v_q.is_mandatory_rule THEN
        v_mandatory_fails := v_mandatory_fails + 1;
      END IF;
    END;
  END LOOP;

  v_score := CASE WHEN v_total = 0 THEN 0 ELSE round(v_correct::numeric * 100 / v_total) END;

  IF v_score >= 70 AND v_mandatory_fails = 0 THEN
    v_status := 'approuve';
  ELSIF v_score >= 50 AND v_mandatory_fails <= 1 THEN
    v_status := 'ambigue';
  ELSE
    v_status := 'refuse';
  END IF;

  INSERT INTO public.guideur_applications (user_id, rules_accepted, status, score, answers)
  VALUES (v_user, true, v_status, v_score, p_answers);

  UPDATE public.profiles
  SET guideur_status = v_status, exam_score = v_score
  WHERE id = v_user;

  RETURN jsonb_build_object('score', v_score, 'status', v_status, 'correct', v_correct, 'total', v_total);
END;
$$;

-- ============ PAIEMENT BOOST ============
CREATE OR REPLACE FUNCTION public.pay_for_boost(p_product uuid, p_package text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_amount bigint;
  v_hours int;
  v_ends timestamptz;
  v_pdg uuid;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('error', 'non_connecte');
  END IF;

  SELECT seller_id INTO v_user FROM public.products WHERE id = p_product;
  IF v_user IS DISTINCT FROM auth.uid() THEN
    RETURN jsonb_build_object('error', 'pas_votre_annonce');
  END IF;

  v_amount := CASE p_package WHEN '24h' THEN 500 WHEN '3j' THEN 1000 WHEN '7j' THEN 2000 ELSE NULL END;
  IF v_amount IS NULL THEN
    RETURN jsonb_build_object('error', 'forfait_invalide');
  END IF;
  v_hours := CASE p_package WHEN '24h' THEN 24 WHEN '3j' THEN 72 WHEN '7j' THEN 168 END;
  v_ends := now() + (v_hours || ' hours')::interval;

  INSERT INTO public.boosts (product_id, seller_id, package_type, amount_fcfa, ends_at)
  VALUES (p_product, v_user, p_package, v_amount, v_ends);

  UPDATE public.products
  SET boost_until = GREATEST(COALESCE(boost_until, now()), v_ends)
  WHERE id = p_product;

  INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
  VALUES (v_user, v_amount, 'boost', 'Boost annonce ' || p_package || ' payé via FedaPay (MTN MoMo / Moov Money)');

  SELECT id INTO v_pdg FROM public.profiles WHERE is_pdg = true LIMIT 1;
  IF v_pdg IS NOT NULL THEN
    UPDATE public.profiles SET balance_fcfa = balance_fcfa + v_amount WHERE id = v_pdg;
    INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
    VALUES (v_pdg, v_amount, 'boost', 'Revenu boost reçu (paiement automatique)');
  END IF;

  RETURN jsonb_build_object('ok', true, 'ends_at', v_ends);
END;
$$;

-- ============ PAIEMENT COMMANDE ============
CREATE OR REPLACE FUNCTION public.pay_order(p_order uuid, p_method text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_buyer uuid;
  v_amount bigint;
  v_pdg uuid;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('error', 'non_connecte');
  END IF;

  SELECT buyer_id, amount_fcfa INTO v_buyer, v_amount
  FROM public.orders WHERE id = p_order;

  IF v_buyer IS NULL THEN
    RETURN jsonb_build_object('error', 'commande_introuvable');
  END IF;
  IF v_buyer IS DISTINCT FROM v_user THEN
    RETURN jsonb_build_object('error', 'pas_votre_commande');
  END IF;

  UPDATE public.orders
  SET status = 'paid', payment_method = COALESCE(p_method, 'fedapay')
  WHERE id = p_order AND status = 'pending';

  INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
  VALUES (v_user, v_amount, 'order_payment', 'Paiement commande via FedaPay (MTN MoMo / Moov Money)');

  SELECT id INTO v_pdg FROM public.profiles WHERE is_pdg = true LIMIT 1;
  IF v_pdg IS NOT NULL THEN
    UPDATE public.profiles SET balance_fcfa = balance_fcfa + v_amount WHERE id = v_pdg;
    INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
    VALUES (v_pdg, v_amount, 'order_payment', 'Encaissement commande (commission 7% + transfert vendeur à la livraison)');
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ============ CONFIRMATION LIVRAISON ============
CREATE OR REPLACE FUNCTION public.confirm_delivery(p_order uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_pdg_share bigint;
  v_guideur_comm bigint := 0;
  v_guideur uuid := NULL;
  v_seller_share bigint;
  v_pdg uuid;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order;
  IF v_order.id IS NULL THEN
    RETURN jsonb_build_object('error', 'commande_introuvable');
  END IF;
  IF v_order.buyer_id IS DISTINCT FROM auth.uid() THEN
    RETURN jsonb_build_object('error', 'seul_acheteur_peut_confirmer');
  END IF;
  IF v_order.status <> 'paid' THEN
    RETURN jsonb_build_object('error', 'mauvais_statut');
  END IF;

  UPDATE public.orders SET status = 'confirmed' WHERE id = p_order;
  UPDATE public.products SET status = 'sold' WHERE id = v_order.product_id;

  v_pdg_share := round(v_order.amount_fcfa * 0.07);
  v_seller_share := v_order.amount_fcfa - v_pdg_share;

  SELECT gc.guideur_id, gc.commission_fcfa INTO v_guideur, v_guideur_comm
  FROM public.guideur_collaborations gc
  WHERE gc.product_id = v_order.product_id
    AND gc.seller_id = v_order.seller_id
    AND gc.status IN ('accepted', 'proposed')
  ORDER BY gc.created_at DESC
  LIMIT 1;

  IF v_guideur IS NOT NULL AND v_guideur_comm > 0 THEN
    v_seller_share := v_seller_share - v_guideur_comm;
  END IF;

  SELECT id INTO v_pdg FROM public.profiles WHERE is_pdg = true LIMIT 1;

  IF v_pdg IS NOT NULL THEN
    UPDATE public.profiles SET balance_fcfa = balance_fcfa + v_pdg_share WHERE id = v_pdg;
    INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
    VALUES (v_pdg, v_pdg_share, 'sale', 'Commission 7% sur vente confirmée');
  END IF;

  UPDATE public.profiles SET balance_fcfa = balance_fcfa + v_seller_share WHERE id = v_order.seller_id;
  INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
  VALUES (v_order.seller_id, v_seller_share, 'sale', 'Ventes : produit vendu (93%)');

  IF v_guideur IS NOT NULL AND v_guideur_comm > 0 THEN
    UPDATE public.profiles SET balance_fcfa = balance_fcfa + v_guideur_comm WHERE id = v_guideur;
    INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
    VALUES (v_guideur, v_guideur_comm, 'commission', 'Commission guideur versée automatiquement');
    UPDATE public.guideur_collaborations SET status = 'paid', sale_confirmed = true
    WHERE id = (SELECT id FROM public.guideur_collaborations WHERE product_id = v_order.product_id AND guideur_id = v_guideur ORDER BY created_at DESC LIMIT 1);
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ============ RETRAIT MOBILE MONEY ============
CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount bigint, p_method text, p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_balance bigint;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('error', 'non_connecte');
  END IF;
  IF p_amount IS NULL OR p_amount < 1000 THEN
    RETURN jsonb_build_object('error', 'montant_minimum_1000');
  END IF;
  IF p_method NOT IN ('mtn', 'moov') THEN
    RETURN jsonb_build_object('error', 'operateur_invalide');
  END IF;

  SELECT balance_fcfa INTO v_balance FROM public.profiles WHERE id = v_user;
  IF v_balance IS NULL OR v_balance < p_amount THEN
    RETURN jsonb_build_object('error', 'solde_insuffisant');
  END IF;

  UPDATE public.profiles SET balance_fcfa = balance_fcfa - p_amount WHERE id = v_user;

  INSERT INTO public.wallet_transactions (user_id, amount_fcfa, type, label)
  VALUES (v_user, p_amount, 'withdrawal',
    'Retrait instantané vers ' || CASE p_method WHEN 'mtn' THEN 'MTN MoMo' ELSE 'Moov Money' END || ' ' || p_phone);

  RETURN jsonb_build_object('ok', true, 'new_balance', v_balance - p_amount);
END;
$$;

-- ============ PERMISSIONS FONCTIONS ============
REVOKE EXECUTE ON FUNCTION public.submit_guideur_exam(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.pay_for_boost(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.pay_order(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.confirm_delivery(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(bigint, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.submit_guideur_exam(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pay_for_boost(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pay_order(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_delivery(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(bigint, text, text) TO authenticated;

-- Colonnes sensibles non modifiables directement par les utilisateurs
GRANT UPDATE (email, full_name, phone, city, role, avatar_url) ON public.profiles TO authenticated;
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (email, full_name, phone, city, role, avatar_url) ON public.profiles TO authenticated;

-- ============ STORAGE (photos annonces) ============
INSERT INTO storage.buckets (id, name, public)
VALUES ('achatia-media', 'achatia-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "achatia_media_read" ON storage.objects;
CREATE POLICY "achatia_media_read" ON storage.objects FOR SELECT
TO anon, authenticated USING (bucket_id = 'achatia-media');

DROP POLICY IF EXISTS "achatia_media_upload" ON storage.objects;
CREATE POLICY "achatia_media_upload" ON storage.objects FOR INSERT
TO authenticated WITH CHECK (bucket_id = 'achatia-media' AND (storage.foldername(name))[1] = auth.uid()::text);
