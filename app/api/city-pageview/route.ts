export async function POST(request: Request) {
  if (
    process.env.VERCEL_ENV !== "production" ||
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("dnt") === "1" ||
    request.headers.get("sec-gpc") === "1"
  ) return new Response(null, { status: 204 });

  const encodedCity = request.headers.get("x-vercel-ip-city");
  const country = request.headers.get("x-vercel-ip-country") ?? "";
  const region = request.headers.get("x-vercel-ip-country-region") ?? "";
  if (!encodedCity || !/^[A-Z]{2}$/.test(country) || !/^[A-Z0-9-]{1,12}$/.test(region)) {
    return new Response(null, { status: 204 });
  }

  let city: string;
  try {
    city = decodeURIComponent(encodedCity).normalize("NFC").trim();
  } catch {
    return new Response(null, { status: 204 });
  }
  if (!city || city.length > 100 || /[\p{Cc}\p{Cf}]/u.test(city)) {
    return new Response(null, { status: 204 });
  }

  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const key = secret ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return new Response(null, { status: 503 });

  try {
    const result = await fetch(`${url}/rest/v1/rpc/count_city_pageview`, {
      method: "POST",
      headers: {
        apikey: key,
        ...(!secret ? { Authorization: `Bearer ${key}` } : {}),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ visitor_city: city, visitor_region: region, visitor_country: country }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000)
    });
    return new Response(null, { status: result.ok ? 204 : 503 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
