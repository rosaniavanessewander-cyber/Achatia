/*
# ACHATIA - Données initiales (v4)

1. Comptes (auth.users uniquement, sans lignes auth.identities — la connexion par mot de
   passe n'utilise pas la table identities, et sa contrainte unique n'autorise qu'une ligne)
- PDG / Propriétaire : pdg@achatia.bj (mot de passe Achatia2026!) — is_pdg + is_admin.
- Vendeur de démonstration : vendeur@achatia.bj (même mot de passe).

2. Contenu
- 6 catégories avec images de couverture HD.
- 12 produits de luxe avec photos réelles, prix en FCFA.
- 3 bannières pour le carrousel de l'accueil.
- 10 questions d'examen guideur (situations réelles), avec règles obligatoires.
*/

DO $$
DECLARE
  v_pdg_id uuid;
  v_vendeur_id uuid;
BEGIN
  SELECT id INTO v_pdg_id FROM auth.users WHERE lower(email) = 'pdg@achatia.bj';
  IF v_pdg_id IS NULL THEN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
      'pdg@achatia.bj', crypt('Achatia2026!', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{"full_name":"Direction ACHATIA (PDG)"}', now(), now())
    RETURNING id INTO v_pdg_id;
  END IF;

  SELECT id INTO v_vendeur_id FROM auth.users WHERE lower(email) = 'vendeur@achatia.bj';
  IF v_vendeur_id IS NULL THEN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
      'vendeur@achatia.bj', crypt('Achatia2026!', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{"full_name":"Boutique Élégance Cotonou"}', now(), now())
    RETURNING id INTO v_vendeur_id;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role, is_admin, is_pdg, phone, city)
  VALUES (v_pdg_id, 'pdg@achatia.bj', 'Direction ACHATIA (PDG)', 'vendeur', true, true, '+229 97 00 00 01', 'Cotonou')
  ON CONFLICT (id) DO UPDATE SET is_pdg = true, is_admin = true;

  INSERT INTO public.profiles (id, email, full_name, role, phone, city)
  VALUES (v_vendeur_id, 'vendeur@achatia.bj', 'Boutique Élégance Cotonou', 'vendeur', '+229 97 00 00 02', 'Cotonou')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.categories (name, slug, image_url, sort) VALUES
  ('Mode & Style', 'mode', 'https://images.pexels.com/photos/41268357/pexels-photo-41268357.jpeg?auto=compress&cs=tinysrgb&w=1200', 1),
  ('Sacs & Maroquinerie', 'sacs', 'https://images.pexels.com/photos/8801079/pexels-photo-8801079.jpeg?auto=compress&cs=tinysrgb&w=1200', 2),
  ('Électronique', 'electronique', 'https://images.pexels.com/photos/11772523/pexels-photo-11772523.jpeg?auto=compress&cs=tinysrgb&w=1200', 3),
  ('Montres & Bijoux', 'bijoux', 'https://images.pexels.com/photos/28135838/pexels-photo-28135838.jpeg?auto=compress&cs=tinysrgb&w=1200', 4),
  ('Beauté & Parfums', 'beaute', 'https://images.pexels.com/photos/37127787/pexels-photo-37127787.jpeg?auto=compress&cs=tinysrgb&w=1200', 5),
  ('Maison & Déco', 'maison', 'https://images.pexels.com/photos/34688219/pexels-photo-34688219.jpeg?auto=compress&cs=tinysrgb&w=1200', 6)
  ON CONFLICT (slug) DO NOTHING;

  INSERT INTO public.products (seller_id, title, description, price_fcfa, category_id, subcategory, condition, location, images, is_pdg_product)
  SELECT p.id, v.title, v.descr, v.price, c.id, v.sub, v.cond, v.loc, v.imgs::jsonb, v.pdg
  FROM (VALUES
    ('pdg@achatia.bj', 'Sac à main cuir premium — Collection Or', 'Sac à main en cuir véritable, finitions dorées, doublure satin. Pièce d''exception livrée avec son dust bag. Idéal cérémonies et usage quotidien raffiné.', 45000, 'sacs', 'Sacs à main', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/8801079/pexels-photo-8801079.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/7953286/pexels-photo-7953286.jpeg?auto=compress&cs=tinysrgb&w=1200"]', true),
    ('pdg@achatia.bj', 'Ensemble wax premium cousu main', 'Ensemble complet en wax authentique, coupe moderne, couture soignée par nos ateliers. Tissu garanti grand teint. Tailles au choix.', 30000, 'mode', 'Femmes', 'neuf', 'Porto-Novo', '["https://images.pexels.com/photos/41268357/pexels-photo-41268357.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/32853982/pexels-photo-32853982.jpeg?auto=compress&cs=tinysrgb&w=1200"]', true),
    ('pdg@achatia.bj', 'Montre dorée Élégance — cadran noir', 'Montre-bracelet dorée avec cadran noir profond, mouvement quartz fiable, bracelet acier doré. Livrée dans son coffret d''origine.', 85000, 'bijoux', 'Montres', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/28135838/pexels-photo-28135838.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/14756492/pexels-photo-14756492.jpeg?auto=compress&cs=tinysrgb&w=1200"]', true),
    ('vendeur@achatia.bj', 'iPhone 13 Pro — 256 Go', 'iPhone 13 Pro, 256 Go, état impeccable, batterie 92%, débloqué tout opérateur. Avec chargeur et coque offerts.', 450000, 'electronique', 'Téléphones', 'occasion', 'Cotonou', '["https://images.pexels.com/photos/30639091/pexels-photo-30639091.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/3945698/pexels-photo-3945698.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Baskets blanches premium — cuir', 'Baskets montantes en cuir blanc, semelle confort, style minimaliste. Pointures 39 à 45 disponibles.', 25000, 'mode', 'Chaussures', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/12628400/pexels-photo-12628400.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/11559288/pexels-photo-11559288.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Boucles d''oreilles or — fait main', 'Boucles d''oreilles artisanales plaquées or, motifs africains, légères et élégantes. Pièces uniques faites main.', 55000, 'bijoux', 'Bijoux', 'neuf', 'Ouidah', '["https://images.pexels.com/photos/22619770/pexels-photo-22619770.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/39153233/pexels-photo-39153233.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Parfum Oud Royal — 100 ml', 'Eau de parfum Oud Royal, notes de bois précieux et ambre, tenue longue durée. Flacon luxe 100 ml, idéal cadeau.', 35000, 'beaute', 'Parfums', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/7702669/pexels-photo-7702669.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/36389336/pexels-photo-36389336.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Canapé design 3 places — salon moderne', 'Canapé 3 places tissu premium, structure hêtre massif, très confortable. Livraison possible à Cotonou et environs.', 250000, 'maison', 'Salon', 'neuf', 'Abomey-Calavi', '["https://images.pexels.com/photos/34688219/pexels-photo-34688219.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/13722826/pexels-photo-13722826.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Robe ankara — coupe chic', 'Robe en wax colorée, coupe cintrée élégante, finitions soignées. Parfaite pour cérémonies et sorties. Tailles 36 à 46.', 18000, 'mode', 'Femmes', 'neuf', 'Porto-Novo', '["https://images.pexels.com/photos/33939066/pexels-photo-33939066.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/20423009/pexels-photo-20423009.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Écouteurs sans fil — boîtier de charge', 'Écouteurs Bluetooth 5.3, son stéréo puissant, autonomie 24h avec boîtier. Neufs sous blister.', 15000, 'electronique', 'Audio', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/3945679/pexels-photo-3945679.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/7068406/pexels-photo-7068406.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Sac de soirée argenté — chaîne dorée', 'Petit sac de soirée effet métallisé argenté, chaîne dorée amovible, fermeture magnétique. Le détail qui fait la tenue.', 38000, 'sacs', 'Sacs à main', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/21263499/pexels-photo-21263499.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/30466066/pexels-photo-30466066.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false),
    ('vendeur@achatia.bj', 'Kit maquillage professionnel', 'Kit complet maquillage pro : fond de teint, palettes, pinceaux. Produits de qualité, adaptés aux peaux noires.', 22000, 'beaute', 'Maquillage', 'neuf', 'Cotonou', '["https://images.pexels.com/photos/7256102/pexels-photo-7256102.jpeg?auto=compress&cs=tinysrgb&w=1200","https://images.pexels.com/photos/3552894/pexels-photo-3552894.jpeg?auto=compress&cs=tinysrgb&w=1200"]', false)
  ) AS v(seller_email, title, descr, price, cat_slug, sub, cond, loc, imgs, pdg)
  JOIN public.profiles p ON p.email = v.seller_email
  JOIN public.categories c ON c.slug = v.cat_slug
  WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE title = v.title);

  INSERT INTO public.banners (image_url, title, subtitle, sort)
  SELECT v.img, v.t, v.s, v.so FROM (VALUES
    ('https://images.pexels.com/photos/37862879/pexels-photo-37862879.jpeg?auto=compress&cs=tinysrgb&w=1200', 'Bienvenue sur ACHATIA', 'Acheter – Vendre – Aider à vendre – Gagner', 1),
    ('https://images.pexels.com/photos/8335273/pexels-photo-8335273.jpeg?auto=compress&cs=tinysrgb&w=1200', 'Nouveautés exclusives', 'Découvrez les pièces vedette de la Direction', 2),
    ('https://images.pexels.com/photos/36704414/pexels-photo-36704414.jpeg?auto=compress&cs=tinysrgb&w=1200', 'Devenez Guideur', 'Aidez à vendre et gagnez des commissions', 3)
  ) AS v(img, t, s, so)
  WHERE NOT EXISTS (SELECT 1 FROM public.banners);

  INSERT INTO public.exam_questions (question, options, correct_index, is_mandatory_rule, sort)
  SELECT v.q, v.o::jsonb, v.ok, v.m, v.so FROM (VALUES
    ('Un vendeur ne répond plus à vos messages depuis 3 jours. Que faites-vous ?',
     '["Je vais chez lui sans prévenir","Je relance poliment via le chat ACHATIA puis j''attends","Je donne mon numéro personnel à l''acheteur pour contourner","J''insulte le vendeur"]', 1, false, 1),
    ('Un acheteur vous propose de vous payer votre commission directement en espèces, hors application. Que faites-vous ?',
     '["J''accepte, c''est plus rapide","J''accepte mais en cachette","Je refuse : tous les paiements et commissions passent obligatoirement par l''application","Je demande un bonus"]', 2, true, 2),
    ('L''acheteur vous dit que le produit reçu ne correspond pas à l''annonce. Que faites-vous ?',
     '["Je lui dis de confirmer quand même la réception","Je l''informe qu''il doit signaler le problème dans l''application et ne pas confirmer la réception","Je mens au vendeur","Je dis que ce n''est pas mon problème"]', 1, false, 3),
    ('Le vendeur augmente le prix après que l''acheteur a accepté. Que faites-vous ?',
     '["Je paie la différence moi-même","Je ne fais rien","Je demande à l''acheteur de payer hors application","Je rappelle que le prix affiché dans l''annonce fait foi et je signale le vendeur s''il refuse"]', 3, false, 4),
    ('Deux guideurs prétendent avoir contribué à la même vente. Comment est tranchée la commission ?',
     '["On partage en deux","La commission revient au guideur dont la collaboration a été enregistrée et acceptée dans l''application","C''est le premier qui crie","Le vendeur choisit son cousin"]', 1, false, 5),
    ('Vous suspectez une arnaque sur une annonce. Que faites-vous ?',
     '["Je partage l''annonce à mes contacts","Je l''ignore","J''utilise le bouton Signaler dans l''application immédiatement","Je négocie avec l''arnaqueur"]', 2, false, 6),
    ('Le vendeur vous demande de mentir à l''acheteur sur l''état du produit. Que faites-vous ?',
     '["Je mens, il est mon ami","Je refuse catégoriquement et je signale le vendeur dans l''application","Je mens mais juste un peu","Je dis à l''acheteur de deviner"]', 1, true, 7),
    ('L''acheteur annule sa commande après que vous avez travaillé. Avez-vous droit à votre commission ?',
     '["Oui, toujours","Non : la commission n''est due qu''après une vente confirmée et payée dans l''application","Oui si je m''énerve","C''est l''acheteur qui décide"]', 1, false, 8),
    ('Le vendeur refuse de payer la commission convenue après la vente. Que faites-vous ?',
     '["Je vais chez lui avec des amis","J''abandonne","La collaboration enregistrée dans l''application fait foi : le paiement de la commission est automatique à la confirmation de la vente, et je signale le litige","Je prends l''argent directement chez le client"]', 2, true, 9),
    ('Vous découvrez une annonce frauduleuse (photos volées, prix trompeur). Que faites-vous ?',
     '["Je la signale dans l''application sans la partager","Je la partage pour rire","Je contacte le vendeur pour menacer","Je ne fais rien"]', 0, false, 10)
  ) AS v(q, o, ok, m, so)
  WHERE NOT EXISTS (SELECT 1 FROM public.exam_questions);
END $$;
