export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  phone: string;
  city: string;
  role: 'acheteur' | 'vendeur' | 'guideur';
  avatar_url: string | null;
  is_admin: boolean;
  is_pdg: boolean;
  guideur_status: 'aucun' | 'en_cours' | 'approuve' | 'refuse' | 'ambigue';
  exam_score: number | null;
  balance_fcfa: number;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  image_url: string;
  sort: number;
}

export interface Product {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price_fcfa: number;
  category_id: string | null;
  subcategory: string | null;
  condition: 'neuf' | 'occasion';
  location: string;
  images: string[];
  status: 'active' | 'paused' | 'sold' | 'deleted';
  is_pdg_product: boolean;
  is_admin_product: boolean;
  commission_fcfa: number;
  boost_until: string | null;
  boost_views: number;
  boost_clicks: number;
  views: number;
  created_at: string;
  seller?: Pick<Profile, 'id' | 'full_name' | 'phone' | 'city' | 'avatar_url'>;
  categories?: Pick<Category, 'id' | 'name' | 'slug'> | null;
}

export interface Banner {
  id: string;
  image_url: string;
  title: string;
  subtitle: string;
  active: boolean;
  sort: number;
}

export interface Conversation {
  id: string;
  product_id: string | null;
  buyer_id: string;
  seller_id: string;
  last_message: string;
  created_at: string;
  product?: Pick<Product, 'id' | 'title' | 'images' | 'price_fcfa'> | null;
  buyer?: Pick<Profile, 'id' | 'full_name'>;
  seller?: Pick<Profile, 'id' | 'full_name'>;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface ExamQuestion {
  id: string;
  question: string;
  options: string[];
  correct_index: number;
  is_mandatory_rule: boolean;
  sort: number;
}

export interface GuideurCollaboration {
  id: string;
  guideur_id: string;
  product_id: string;
  seller_id: string;
  commission_fcfa: number;
  status: 'proposed' | 'accepted' | 'completed' | 'paid' | 'refused';
  sale_confirmed: boolean;
  created_at: string;
  product?: Pick<Product, 'id' | 'title' | 'images' | 'price_fcfa'> | null;
}

export interface Order {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  guideur_id: string | null;
  amount_fcfa: number;
  status: 'pending' | 'paid' | 'delivered' | 'confirmed' | 'cancelled';
  payment_method: string;
  created_at: string;
  product?: Pick<Product, 'id' | 'title' | 'images'> | null;
}

export interface WalletTransaction {
  id: string;
  user_id: string;
  amount_fcfa: number;
  type: 'sale' | 'commission' | 'boost' | 'withdrawal' | 'order_payment' | 'bonus';
  label: string;
  created_at: string;
}

export interface ReportRow {
  id: string;
  reporter_id: string;
  product_id: string | null;
  conversation_id: string | null;
  reason: string;
  details: string;
  status: 'open' | 'resolved';
  created_at: string;
}

export interface GuideurApplication {
  id: string;
  user_id: string;
  rules_accepted: boolean;
  status: 'en_cours' | 'approuve' | 'refuse' | 'ambigue';
  score: number | null;
  answers: unknown;
  created_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email'>;
}

export const BOOST_PACKS = [
  { key: '24h' as const, label: '24 heures', price: 500 },
  { key: '3j' as const, label: '3 jours', price: 1000 },
  { key: '7j' as const, label: '7 jours', price: 2000 },
];
