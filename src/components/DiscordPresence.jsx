import { useEffect, useState } from 'preact/hooks'

const DISCORD_ID = '988061028489236579'
const LANYARD_WS_URL = 'wss://api.lanyard.rest/socket'
const LANYARD_REST_URL = `https://api.lanyard.rest/v1/users/${DISCORD_ID}`

function fmtMs(ms) {
  const t = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(t / 60)
  const s = t % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function getActivityImageUrl(activity) {
  if (!activity.assets?.large_image) return ''
  if (activity.assets.large_image.startsWith('mp:external/')) {
    return `https://media.discordapp.net/external/${activity.assets.large_image.slice(12)}`
  }
  if (activity.application_id) {
    return `https://cdn.discordapp.com/app-assets/${activity.application_id}/${activity.assets.large_image}.png`
  }
  return ''
}

export default function DiscordPresence() {
  const [data, setData] = useState(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let disposed = false
    let ws = null
    let heartbeatTimer = null
    let reconnectTimer = null
    let retryDelay = 3000
    let hasReceivedData = false

    async function fetchFallback() {
      try {
        const res = await fetch(LANYARD_REST_URL)
        const json = await res.json()
        if (!disposed && json?.data) {
          hasReceivedData = true
          setData(json.data)
          setNow(Date.now())
        }
      } catch (e) {
        console.error('Lanyard Fetch Error:', e)
      }
    }

    function clearTimers() {
      if (heartbeatTimer !== null) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
    }

    function connect() {
      if (disposed) return
      clearTimers()

      try {
        ws = new WebSocket(LANYARD_WS_URL)
      } catch (e) {
        console.error('Lanyard WebSocket Error:', e)
        if (!hasReceivedData) fetchFallback()
        return
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.op === 1 && msg.d?.heartbeat_interval) {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: DISCORD_ID } }))
            }
            if (heartbeatTimer !== null) clearInterval(heartbeatTimer)
            heartbeatTimer = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: 3 }))
              }
            }, msg.d.heartbeat_interval)
          } else if (
            msg.op === 0 &&
            (msg.t === 'INIT_STATE' || msg.t === 'PRESENCE_UPDATE') &&
            msg.d
          ) {
            if (!disposed) {
              hasReceivedData = true
              retryDelay = 3000
              setData(msg.d)
              setNow(Date.now())
            }
          }
        } catch (e) {
          console.error('Lanyard Parse Error:', e)
        }
      }

      ws.onerror = () => {
        if (!hasReceivedData) fetchFallback()
      }

      ws.onclose = () => {
        if (heartbeatTimer !== null) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = null
        }
        if (disposed) return
        if (!hasReceivedData) fetchFallback()
        if (!document.hidden) {
          reconnectTimer = setTimeout(connect, retryDelay)
          retryDelay = Math.min(retryDelay * 2, 30000)
        }
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) return
      setNow(Date.now())
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        retryDelay = 3000
        connect()
      }
    }

    connect()
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      disposed = true
      clearTimers()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (ws) {
        ws.onclose = null
        ws.onerror = null
        ws.close()
      }
    }
  }, [])

  const isSpotify = Boolean(data?.listening_to_spotify && data?.spotify)
  const activities = data?.activities
    ? data.activities.filter((a) => a.type !== 4)
    : []
  const hasTimedActivity = !isSpotify && activities.some((a) => a.timestamps?.start)

  useEffect(() => {
    if (!isSpotify && !hasTimedActivity) return

    let tick = null

    const startTick = () => {
      if (tick !== null || document.hidden) return
      setNow(Date.now())
      tick = setInterval(() => {
        setNow(Date.now())
      }, 1000)
    }

    const stopTick = () => {
      if (tick === null) return
      clearInterval(tick)
      tick = null
    }

    const handleVisibilityChange = () => {
      if (document.hidden) stopTick()
      else startTick()
    }

    startTick()
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      stopTick()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isSpotify, hasTimedActivity])

  let content

  if (!data) {
    content = (
      <div className="meta-row">
        <span className="meta-label">Activity</span>
        <span className="meta-value">Loading...</span>
      </div>
    )
  } else if (isSpotify) {
    const { song, artist, album, album_art_url, timestamps } = data.spotify
    const elapsed = Math.max(0, now - timestamps.start)
    const duration = timestamps.end - timestamps.start
    const pct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0

    content = (
      <>
        <div className="meta-row">
          <span className="meta-label">Playing</span>
          <span className="meta-value">
            <strong>{song}</strong>
            <br />
            <span style={{ fontSize: '0.8rem', color: '#c4a98b' }}>by {artist}</span>
          </span>
        </div>
        <div className="meta-row" style={{ marginTop: '8px' }}>
          <span className="meta-label" />
          <div style={{ width: '100%', maxWidth: '250px' }}>
            {album_art_url && (
              <img
                src={album_art_url}
                alt={album}
                width="48"
                height="48"
                loading="lazy"
                decoding="async"
                style={{
                  borderRadius: '4px',
                  display: 'block',
                  marginBottom: '10px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                }}
              />
            )}
            <div>
              <div
                style={{
                  height: '3px',
                  borderRadius: '2px',
                  background: 'rgba(255,255,255,0.1)',
                  overflow: 'hidden',
                  marginBottom: '6px',
                }}
              >
                <div
                  id="spotify-bar"
                  style={{
                    height: '100%',
                    width: `${pct}%`,
                    background: '#d4b595',
                    borderRadius: '2px',
                    transition: 'width 0.95s linear',
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                  color: '#c4a98b',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span id="spotify-elapsed">{fmtMs(elapsed)}</span>
                <span>{fmtMs(duration)}</span>
              </div>
            </div>
          </div>
        </div>
      </>
    )
  } else if (activities.length > 0) {
    content = activities.map((a, i) => {
      const imgUrl = getActivityImageUrl(a)
      return (
        <div key={a.id || `${a.name}-${i}`} style={{ marginTop: '8px' }}>
          <div className="act-card">
            {imgUrl && (
              <img
                src={imgUrl}
                alt={a.name}
                width="48"
                height="48"
                loading="lazy"
                decoding="async"
                style={{ borderRadius: '6px', flexShrink: 0, objectFit: 'cover' }}
              />
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fdfbf7' }}>{a.name}</p>
              {a.details && (
                <p style={{ fontSize: '0.8rem', color: '#e8e2d2', marginTop: '2px' }}>{a.details}</p>
              )}
              {a.state && (
                <p style={{ fontSize: '0.8rem', color: '#c4a98b', marginTop: '2px' }}>{a.state}</p>
              )}
              {a.timestamps?.start && (
                <p
                  id={`act-time-${i}`}
                  style={{
                    fontSize: '0.75rem',
                    color: '#c4a98b',
                    marginTop: '4px',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {`${fmtMs(now - a.timestamps.start)} elapsed`}
                </p>
              )}
            </div>
          </div>
        </div>
      )
    })
  } else {
    content = (
      <div className="meta-row">
        <span className="meta-label">activity</span>
        <span className="meta-value">Nothing right now</span>
      </div>
    )
  }

  return (
    <div className="discord-rpc">
      <p className="rpc-title">Playing Status</p>
      <div id="discord-meta">{content}</div>
    </div>
  )
}
