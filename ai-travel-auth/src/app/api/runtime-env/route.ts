import { NextResponse } from 'next/server';

export async function GET() {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
	if (!url || !anonKey) {
		return NextResponse.json(
			{ error: 'Missing Supabase public environment variables' },
			{ status: 500, headers: { 'Cache-Control': 'no-store' } }
		);
	}
	return NextResponse.json(
		{ url, anonKey },
		{ status: 200, headers: { 'Cache-Control': 'no-store' } }
	);
}


