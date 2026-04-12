import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://zhmisnpjohjieuoyfgpb.supabase.co";
const supabaseKey = "sb_publishable_1Chp9TBZy7V0a2lEIheWQw_anRUolSH";

export const supabase = createClient(supabaseUrl, supabaseKey);