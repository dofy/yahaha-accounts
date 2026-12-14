import { base64url } from 'jose'

// Xiangqi lessons and opening decisions use different prefixes.
const lessonVariant = "CASE WHEN lesson GLOB 'x-*' OR lesson GLOB 'xo-*' THEN 'xiangqi' ELSE 'chess' END"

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
    query(`SELECT ${lessonVariant} AS variant,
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

const recordLimit = 20
export const recordFilters = {
  matches: { all: '全部', computer: '人机对局', friend: '好友对局', record: '棋谱' },
  lessons: { all: '全部', studying: '学习中', completed: '已完成' },
}

export function recordOptions(params) {
  const game = params.get('game')
  const view = params.get('view') ?? 'matches'
  const filter = params.get('filter') ?? 'all'
  const page = params.get('page') ?? '1'
  if (!['chess', 'xiangqi', 'battleship'].includes(game) || !/^[1-9]\d{0,5}$/.test(page)) return null
  if (game === 'battleship' ? view !== 'matches' || filter !== 'all'
    : !Object.hasOwn(recordFilters, view) || !Object.hasOwn(recordFilters[view], filter)) return null
  return { game, view, filter, page: Number(page) }
}

async function chessRows(db, { game, view, filter, page }, user) {
  const lessons = view === 'lessons'
  const where = [lessons ? `${lessonVariant} = ?` : 'variant = ?']
  const args = [game]
  if (user) {
    where.push('owner = ?')
    args.push(await chessOwner(user.id))
  }
  if (filter !== 'all') {
    if (lessons) where.push(filter === 'completed' ? 'completed_at > 0' : 'completed_at = 0')
    else {
      where.push('kind = ?')
      args.push(filter)
    }
  }
  const sql = lessons
    ? `SELECT owner, lesson, errors, completed_at AS completed, updated, json_array_length(line) AS steps
       FROM training_stats LEFT JOIN lesson_progress USING (owner, lesson)`
    : `SELECT owner, kind, side, level, started, updated, resigned, winner, moves, start_fen AS fen FROM games`
  const { results } = await db.prepare(`${sql} WHERE ${where.join(' AND ')}
    ORDER BY updated DESC, owner, ${lessons ? 'lesson' : 'game'} LIMIT ? OFFSET ?`)
    .bind(...args, recordLimit + 1, (page - 1) * recordLimit).all()
  return results
}

// Results contain one row per signed-in participant. Page by match, including one-sided results.
async function battleRows(db, { page }, user) {
  const { results } = await db.prepare(`SELECT game,
    json_group_array(json_object('subject',subject,'won',won)) AS players FROM results
    ${user ? 'WHERE subject = ?' : ''} GROUP BY game ORDER BY max(rowid) DESC LIMIT ? OFFSET ?`)
    .bind(...(user ? [user.id] : []), recordLimit + 1, (page - 1) * recordLimit).all()
  return results.map(({ game, players }) => ({ game, players: JSON.parse(players) }))
}

async function playerNames(db, rows, battle) {
  const wanted = new Set(battle ? rows.flatMap(row => row.players.map(p => p.subject)) : rows.map(r => r.owner))
  // Sprout stores a one-way owner hash. Bound the reverse lookup on the global page.
  // Individual account pages always use the exact owner, regardless of directory size.
  const ids = new Map()
  if (battle) {
    for (const subject of wanted) ids.set(subject, subject)
  } else {
    const { results } = await db.prepare('SELECT id FROM user ORDER BY rowid DESC LIMIT 500').all()
    await Promise.all(results.map(async ({ id }) => {
      const owner = await chessOwner(id)
      if (wanted.has(owner)) ids.set(id, owner)
    }))
  }
  if (!ids.size) return new Map()
  const { results } = await db.prepare(`SELECT id, substr(email,1,instr(email,'@')-1) AS username
    FROM user WHERE id IN (${[...ids].map(() => '?').join(',')})`).bind(...ids.keys()).all()
  return new Map(results.map(player => [ids.get(player.id), player]))
}

export function gameRecords(env, options, user) {
  const battle = options.game === 'battleship'
  return readSource(battle ? env.BATTLESHIP_DB : env.CHESS_DB, async db => {
    const results = await (battle ? battleRows : chessRows)(db, options, user)
    const rows = results.slice(0, recordLimit)
    if (!battle && options.view === 'matches') {
      for (const row of rows) {
        row.moves = JSON.parse(row.moves)
        if (!Array.isArray(row.moves) || row.moves.some(move => typeof move !== 'string'))
          throw new Error('Invalid moves')
      }
    }
    const names = !user && rows.length ? await playerNames(env.DB, rows, battle) : new Map()
    return { rows, names, next: results.length > recordLimit }
  })
}
