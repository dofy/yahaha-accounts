import { base64url } from 'jose'

// Matches the two Sprout Workers. Display names and player IDs are not account identifiers.
async function chessOwner(id) {
  const key = JSON.stringify(['https://auth.yahaha.net/api/auth', id])
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return base64url.encode(new Uint8Array(hash))
}

async function chessReport(db, id) {
  const owner = id ? await chessOwner(id) : null
  const query = (sql) => {
    const statement = db.prepare(sql)
    return owner ? statement.bind(owner) : statement
  }
  // A friend's game may be saved by both players. Count saves, not unique matches.
  const where = owner ? 'WHERE owner = ?' : ''
  const [games, lessons] = await db.batch([
    query(`SELECT variant, count(DISTINCT owner) AS players, count(*) AS saves,
      sum(kind = 'computer') AS computer, sum(kind = 'friend') AS friends,
      sum(kind = 'record') AS records
      FROM games ${where} GROUP BY variant`),
    query(`SELECT CASE WHEN lesson GLOB 'x-*' THEN 'xiangqi' ELSE 'chess' END AS variant,
      count(*) AS started, sum(completed_at > 0) AS completed
      FROM training_stats ${where} GROUP BY variant`),
  ])
  return Object.fromEntries(['chess', 'xiangqi'].map((variant) => [variant, {
    ...games.results.find((row) => row.variant === variant),
    ...lessons.results.find((row) => row.variant === variant),
  }]))
}

function battleReport(db, id) {
  const statement = db.prepare(`SELECT count(DISTINCT subject) AS players,
    count(DISTINCT game) AS matches, count(*) AS results,
    count(CASE WHEN won = 1 THEN 1 END) AS wins, count(CASE WHEN won = 0 THEN 1 END) AS losses
    FROM results ${id ? 'WHERE subject = ?' : ''}`)
  return (id ? statement.bind(id) : statement).first()
}

async function readSource(db, read, id) {
  if (!db) return { unavailable: '未接入' }
  try {
    return await read(db, id)
  } catch {
    // Never expose database errors or block account management if a game is unavailable.
    return { unavailable: '读取失败，请稍后重试' }
  }
}

export async function gameReport(env, id) {
  const [sprout, battleship] = await Promise.all([
    readSource(env.CHESS_DB, chessReport, id),
    readSource(env.BATTLESHIP_DB, battleReport, id),
  ])
  return { chess: sprout.chess ?? sprout, xiangqi: sprout.xiangqi ?? sprout, battleship }
}
