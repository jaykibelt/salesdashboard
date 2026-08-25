// ============================================
// Supabase Configuration
// ============================================
// Your Supabase project credentials are configured here.

const SUPABASE_CONFIG = {
  url: "https://orumusgkzwhrzamlrgqb.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ydW11c2drendocnphbWxyZ3FiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc0NzI4NzUsImV4cCI6MjEwMzA0ODg3NX0.8lrgxAxMxe0sOsFVD1CeCRcCzZl3KydiFyZ1VJkyQto",

  // Actual table names from your Supabase
  tables: {
    orders: "orders",
    products: "products",
    users: "users",
    destinations: "destinations",
  },

  // SIM mode mapping (products.simMode)
  simModes: {
    1: "Plastic SIM",
    2: "eSIM",
  },

  // User roles (users.user_role)
  userRoles: {
    1: "Customer",
    2: "Staff",
  },
};

window.SUPABASE_CONFIG = SUPABASE_CONFIG;
