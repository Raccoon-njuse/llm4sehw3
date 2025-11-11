import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let supabaseClientPromise: Promise<SupabaseClient> | null = null;

async function createSupabaseClient(): Promise<SupabaseClient> {
	// Server runtime: can read env variables at request time
	if (typeof window === 'undefined') {
		const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
		const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
		if (!supabaseUrl || !supabaseAnonKey) {
			throw new Error('Supabase environment variables are not set on the server.');
		}
		return createClient(supabaseUrl, supabaseAnonKey);
	}

	// Client runtime: fetch public runtime envs from API
	const res = await fetch('/api/runtime-env', { cache: 'no-store' });
	if (!res.ok) {
		throw new Error('Failed to load Supabase runtime configuration.');
	}
	const json: { url?: string; anonKey?: string } = await res.json();
	if (!json.url || !json.anonKey) {
		throw new Error('Supabase runtime configuration is missing.');
	}
	return createClient(json.url, json.anonKey);
}

export async function getSupabaseClient(): Promise<SupabaseClient> {
	if (!supabaseClientPromise) {
		supabaseClientPromise = createSupabaseClient();
	}
	return supabaseClientPromise;
}




