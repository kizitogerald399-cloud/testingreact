const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

const supabaseAdmin = env.supabaseUrl && env.supabaseSecretKey
  ? createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  : null;

module.exports = { supabaseAdmin };
