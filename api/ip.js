export default async function handler(req, res) {
  try {
    const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()
    const target = String(req.query.ip ?? forwarded).trim()
    const response = await fetch(`https://ipwho.is/${target}`)
    const body = await response.text()

    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.setHeader('cache-control', 'no-store')
    res.status(response.status).send(body)
  } catch {
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.status(502).send(JSON.stringify({ success: false, message: 'upstream unavailable' }))
  }
}
