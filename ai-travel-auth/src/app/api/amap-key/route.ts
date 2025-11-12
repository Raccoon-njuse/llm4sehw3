import { NextResponse } from 'next/server';

export async function GET() {
	const amapKey = process.env.NEXT_PUBLIC_AMAP_KEY;

	if (!amapKey) {
		return NextResponse.json(
			{ error: 'Missing `NEXT_PUBLIC_AMAP_KEY` environment variable.' },
			{ status: 404, headers: { 'Cache-Control': 'no-store' } }
		);
	}

	return NextResponse.json(
		{ key: amapKey },
		{ status: 200, headers: { 'Cache-Control': 'no-store' } }
	);
}


