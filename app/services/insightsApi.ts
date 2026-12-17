import { saveBlob } from '~/utils/download'
import { getWisefoodRestApiUrl } from '~/utils/runtimeConfig'
import { ref } from 'vue'
import wisefoodRestApi from './wisefoodRestApi'

/**
 * The read side of activity analytics — what the Insights console shows.
 *
 * Distinct from `analyticsApi`, which is the write side (client events going
 * out). Everything here is admin/expert only at the gateway; a normal user has
 * no route to any of it.
 *
 * Follows the console's established shape: every call degrades to an empty
 * result rather than throwing, so a page renders its empty state instead of a
 * stack trace when analytics is switched off or the schema is not applied.
 */

const unwrap = <T>(payload: unknown, key: string, fallback: T): T => {
  const envelope = payload as { result?: Record<string, unknown> } | null
  const result = envelope?.result ?? (payload as Record<string, unknown> | null)
  const value = result?.[key]
  return (value ?? fallback) as T
}

const asResult = <T>(payload: unknown, fallback: T): T => {
  const envelope = payload as { result?: unknown } | null
  return ((envelope?.result ?? payload) ?? fallback) as T
}

export interface Window { days: number, since: string, until: string }

export interface PeriodTotals {
  events: number
  active_users: number
  sessions: number
  searches: number
  searches_with_no_results: number
  zero_result_rate: number
  feedback: number
  feedback_negative: number
  negative_feedback_rate: number
  cost_usd: number
}

export interface Overview extends Window {
  /** The same figures for the period before this one, so a number can be
   *  read as a direction rather than a total. */
  previous: PeriodTotals
  events: number
  active_users: number
  sessions: number
  guest_sessions: number
  /** Why the per-person figures may read zero. Under opt-in, activity is
   *  counted but nobody is named until they agree, so a healthy session count
   *  beside zero identified users is the setting working, not a fault. */
  consent: {
    mode: string
    consented_users: number
  }
  events_by_app: Array<{ app: string, events: number }>
  daily: Array<{ day: string, events: number, active_users: number }>
  searches: number
  searches_with_no_results: number
  zero_result_rate: number
  feedback: number
  feedback_new: number
  feedback_negative: number
  negative_feedback_rate: number
  llm_calls: number
  total_tokens: number
  cost_usd: number
}

export interface AttentionItem {
  key: string
  severity: 'error' | 'warning' | 'info'
  count: number
  title: string
  detail: string
  action: string
  to: string
}

export interface TrendingRow {
  query: string
  query_hash: string
  searches: number
  sessions: number
  zero_result: number
  previous: number
  /** Null when the query is new this window — "no previous data" is not "+100%". */
  change_pct: number | null
  is_new: boolean
}

export interface ZeroResultRow {
  query: string
  searches: number
  sessions: number
  last_seen: string | null
  surface: string
}

export interface UserRow {
  /** The consenting person's name, resolved by the gateway. `resolved` says
   *  whether it is a real name or a fallback to their short id. */
  display_name?: string
  username?: string | null
  resolved?: boolean
  user_id: string
  events: number
  sessions: number
  first_seen: string | null
  last_seen: string | null
  questions_asked: number
  searches: number
  chat_turns: number
  total_tokens: number
  cost_usd: number
  /** Estimated, not measured: nothing records a closed tab, so this is read
   *  from the events somebody produced. See `time_basis` on the response. */
  seconds_active: number
  visits: number
  /** app name -> what they spent there. The answer to "FoodScholar or
   *  FoodChat?" is this, per person. */
  time_by_app: Record<string, { seconds: number, visits: number }>
}

/** How the time figures were arrived at, so every surface says the same. */
export interface TimeBasis {
  estimated: boolean
  idle_gap_minutes: number
  tail_seconds: number
  note: string
}

/** Hours and minutes, for a column that has to stay narrow. */
export function humanDuration(seconds: number | null | undefined): string {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  if (total < 60) return `${total}s`
  const minutes = Math.round(total / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`
}

export interface UsageRow {
  calls: number
  total_tokens: number
  cost_usd: number
  /** Reported apart as well as together: output tokens cost several times
   *  input on every provider here, so a single total is the one number from
   *  which cost cannot be reconstructed. */
  input_tokens: number
  output_tokens: number
  /** Calls whose model has no known rate. Their tokens count; their cost does
   *  not, so any spend figure containing them is a floor. */
  unpriced_calls: number
  p95_ms: number | null
  model?: string
  app?: string
  feature?: string
  user_id?: string
  provider?: string
}

/** How much of the spend figure is actually grounded in a known rate. */
export interface PricingCoverage {
  calls: number
  unpriced_calls: number
  priced_share: number
  unpriced_tokens: number
  unpriced_models: Array<{ model: string | null, calls: number }>
  /** The date the built-in rate table was taken from the providers' pricing
   *  pages. These are list prices, not an invoice. */
  rates_as_of: string
}

export interface FeedbackRow {
  id: number
  occurred_at: string
  request_id: string | null
  user_id: string | null
  member_id: string | null
  app: string
  target_type: string
  target_id: string | null
  rating_kind: string
  rating_value: string | null
  rating_value_num: number | null
  reason: string | null
  comment: string | null
  source: string
  status: 'new' | 'triaged' | 'resolved'
  /** The session the complaint came out of, so a rating leads to what the
   *  person was actually doing when they gave it. */
  client_session_id: string | null
}

export interface QaRequestRow {
  request_id: string
  question: string
  mode: string
  model: string
  language: string
  created_at: string
  user_id: string | null
  member_id: string | null
  correlation_id: string | null
  confidence: string | null
  articles_consulted: number
  cache_hit: boolean
  has_feedback: boolean
  feedback_count: number
  has_negative_feedback: boolean
  answer_preview: string | null
}

export interface QaRequestDetail extends QaRequestRow {
  primary_answer: Record<string, unknown> | null
  secondary_answer: Record<string, unknown> | null
  retrieved_article_urns: string[]
  pipeline_meta: Record<string, unknown> | null
  feedback: Array<Record<string, unknown>>
}

export interface ReviewRow {
  id: number
  created_at: string
  reviewer_id: string
  reviewer_name: string | null
  target_type: string
  target_id: string
  verdict: string
  notes: string | null
  tags: string[]
}

/** A run of the same step, as one step with a count. */
export interface JourneyStep {
  step: string
  repeats: number
  /** Set on period reports, where a run of three and a run of seven group. */
  or_more?: boolean
}

export interface ChatLookup {
  query: string | null
  results: number | null
  zero_result: boolean
  relaxed: boolean
}

export interface ChatPlanMade {
  plan_id: string | null
  plan_type: string | null
  version: number | null
  refinement: boolean
  item_count: number | null
}

/** A turn of a FoodChat conversation, with what it produced. */
export interface ChatTurnStep {
  kind: 'turn'
  occurred_at: string | null
  intent: string | null
  /** ok | busy | error */
  outcome: string
  opening_turn: boolean
  latency_ms: number | null
  llm_calls: number
  cost_usd: number | null
  plan: ChatPlanMade | null
  lookups: ChatLookup[]
}

/** A plan that could not be hung on the turn that made it. */
export interface ChatPlanStep extends ChatPlanMade {
  kind: 'plan_generated'
  occurred_at: string | null
}

export interface ChatSavedStep {
  kind: 'plan_saved'
  occurred_at: string | null
  plan_id: string | null
}

/** One thing that happened in a FoodChat conversation. */
export type ChatStep = ChatTurnStep | ChatPlanStep | ChatSavedStep

export interface ChatConversation {
  conversation_id: string
  started_at: string | null
  ended_at: string | null
  turns: number
  failed_turns: number
  busy_turns: number
  plans_generated: number
  plans_refined: number
  plans_saved: number
  lookups: number
  llm_calls: number
  cost_usd: number
  path: JourneyStep[]
  steps: ChatStep[]
  steps_truncated: boolean
}

export interface ScholarQuestion {
  occurred_at: string | null
  /** Null unless the person agreed and typed-text capture was on. */
  question: string | null
  mode: string | null
  language: string | null
  cache_hit: boolean | null
  confidence: string | number | null
  articles_consulted: number | null
  sources_found: number | null
  latency_ms: number | null
  qa_request_id: string | null
  rating: string | null
  answered: boolean
}

/** What one session did in each product, as steps rather than rows. */
export interface SessionJourney {
  foodchat: {
    conversations: ChatConversation[]
    totals: {
      conversations: number
      turns: number
      failed_turns: number
      busy_turns: number
      plans_generated: number
      plans_refined: number
      plans_saved: number
      lookups: number
      rated_up: number
      rated_down: number
    }
  }
  foodscholar: {
    questions: ScholarQuestion[]
    totals: {
      questions: number
      answered: number
      from_cache: number
      rated: number
      rated_negative: number
      citations_opened: number
    }
  }
  recipes: {
    totals: {
      searches: number
      found_nothing: number
      loosened: number
      suggestions: number
      results_opened: number
      recipes_viewed: number
      compared: number
      favourited: number
      unfavourited: number
      searched_then_opened: boolean
    }
  }
}

/** A rating as it rides on a story moment: the verdict and the words left with it. */
export interface StoryRating {
  /** The feedback row, for reading the exchange it was about. */
  feedback_id: number | null
  value: string | null
  negative: boolean
  reason: string | null
  comment: string | null
}

/**
 * One thing that happened in a session, wherever it was recorded.
 *
 * `kind` decides which of the optional fields are present; every one is
 * optional so a moment the console does not know yet still renders as text.
 */
export interface StoryMoment {
  id: number
  kind: 'turn' | 'plan_generated' | 'plan_saved' | 'rating' | 'question' | 'search'
    | 'page' | 'recipe_view' | 'result_opened' | 'compare' | 'favourite' | 'unfavourite'
    | 'citation' | 'abandoned' | 'reading' | 'error' | 'client_error' | 'frustration'
    | 'event' | string
  product: string | null
  occurred_at: string
  /** Seconds since the session's first moment. */
  offset_seconds: number
  /** Seconds since the moment before. Null on the first. */
  gap_seconds: number | null
  // FoodChat
  conversation_id?: string | null
  number?: number
  intent?: string | null
  outcome?: string | null
  opening_turn?: boolean
  latency_ms?: number | null
  llm_calls?: number
  cost_usd?: number | null
  plan?: ChatPlanMade | null
  lookups?: ChatLookup[]
  plan_id?: string | null
  plan_type?: string | null
  version?: number | null
  refinement?: boolean
  item_count?: number | null
  // Ratings: the moment itself, or the rating a question carries
  target_type?: string | null
  target_id?: string | null
  feedback_id?: number | null
  value?: string | null
  negative?: boolean
  reason?: string | null
  comment?: string | null
  rating?: StoryRating | null
  // FoodScholar
  question?: string | null
  answered?: boolean
  mode?: string | null
  confidence?: string | number | null
  articles_consulted?: number | null
  sources_found?: number | null
  qa_request_id?: string | null
  cache_hit?: boolean | null
  // Searches and recipes
  surface?: string | null
  query?: string | null
  results?: number | null
  zero_result?: boolean
  relaxed?: boolean
  recipe_id?: string | null
  position?: number | null
  source?: string | null
  entry_type?: string | null
  urn?: string | null
  // Pages, errors, clicks, everything else
  path?: string | null
  previous?: string | null
  status?: number | null
  route?: string | null
  method?: string | null
  duration_ms?: number | null
  name?: string | null
  message?: string | null
  handled?: boolean | null
  click_kind?: string | null
  element_key?: string | null
  element_label?: string | null
  element_role?: string | null
  area?: string | null
  clicks?: number
  event_type?: string | null
  feature?: string | null
  action?: string | null
  /**
   * How many times this error happened in this part of the visit. The story
   * tells a repeated failure once; absent on anything that is not an error,
   * and from an API older than that.
   */
  repeats?: number
  /** Seconds into the visit of the last repeat. Absent when it happened once. */
  last_offset_seconds?: number
}

export interface StoryChapter {
  id: number
  /** `foodchat` | `foodscholar` | `recipes` | `other` */
  product: string
  conversation_id: string | null
  started_at: string
  ended_at: string
  offset_seconds: number
  duration_seconds: number
  counts: {
    turns: number
    failed_turns: number
    plans: number
    plans_saved: number
    questions: number
    unanswered: number
    searches: number
    found_nothing: number
    recipes_opened: number
    rated_up: number
    rated_down: number
    errors: number
    frustration: number
    pages: number
  }
  moments: StoryMoment[]
}

/** The session told once, in order, chapter by chapter. */
export interface SessionStory {
  chapters: StoryChapter[]
  moments: number
  total: number
  truncated: boolean
}

/** One message of the exchange around a rated FoodChat reply. */
export interface ExchangeMessage {
  id: number
  role: string
  content: string
  truncated: boolean
  intent: string | null
  plan_id: string | null
  timestamp: string | null
  is_rated: boolean
}

/** What a piece of feedback was about, read from the service that holds it. */
export interface FeedbackContext {
  feedback: FeedbackRow
  kind: string
  available: boolean
  /** Why it is not available, when it is not. */
  reason: string | null
  exchange: {
    message_id?: string
    session_id?: string
    messages?: ExchangeMessage[]
    session_messages?: number
    // A FoodScholar answer comes back as its review payload instead.
    [key: string]: unknown
  } | null
}

export interface PlanPlate {
  recipe_id: string | null
  title: string
  role: string
  kcal: number | null
  match_reasons: string[]
}

/** What one FoodChat plan put on the table, and how it was judged. */
export interface PlanReview {
  plan_id: string
  available: boolean
  reason: string | null
  plan: {
    plan_id: string
    session_id: string
    plan_type: string
    version: number
    parent_id: string | null
    saved: boolean
    saved_at: string | null
    created_at: string | null
    meals: Array<{ day: number | null, meal_type: string, plates: PlanPlate[] }>
    reasoning: string | null
    scores: Array<{ name: string, score: number | null, reasoning: string | null }>
    metrics: Record<string, unknown> | null
    constraints_applied: Array<{
      constraint?: string
      type?: string
      status?: string
      source?: string
      detail?: string
      kind?: string
    }>
    /** What the plan was asked for; null for plans made before it was kept. */
    request?: PlanRequest | null
  } | null
}

/**
 * What a FoodChat plan was asked for, kept with the plan: the member's
 * message, FoodChat's reading of it (the planning state) and the profile
 * fields it planned around.
 */
export interface PlanRequest {
  /** The latest message before the plan. */
  message: string | null
  /** Everything the member wrote since the previous plan, oldest first. */
  messages?: string[]
  reading: {
    spec?: {
      num_days?: number
      meals?: string[]
      plates?: Record<string, unknown>
      slot_food_groups?: Record<string, unknown>
    }
    anchors?: Record<string, unknown>
    excluded_recipe_ids?: string[]
    use_favorites?: boolean | null
    pantry?: string[]
    diet_tags?: string[]
    claim_tags?: string[]
    max_minutes?: number | null
    cuisines?: string[]
    moods?: string[]
    flavor_profiles?: string[]
    food_groups?: string[]
  } | null
  profile: {
    diet?: string[]
    allergies?: string[]
    calorie_target?: number | null
    dietary_goals?: string[]
    min_nutri_score?: string | null
    food_likes?: string[]
    food_dislikes?: string[]
    preferences?: string[]
    age_group?: string | null
  } | null
}

/** One message of a FoodChat conversation, as a reviewer reads it. */
export interface TranscriptMessage {
  id: number
  role: 'user' | 'assistant' | string
  content: string
  truncated: boolean
  /** How FoodChat read the turn; stamped since 2026-11-17, null before. */
  intent: string | null
  /** The plan this reply made; stamped since 2026-11-17, null before. */
  plan_id: string | null
  timestamp: string | null
}

/** One FoodChat conversation: every message, and every plan with its request. */
export interface ConversationReview {
  session_id: string
  available: boolean
  reason: string | null
  transcript: {
    session_id: string
    created_at: string | null
    truncated: boolean
    messages: TranscriptMessage[]
    plans: Array<{
      plan_id: string
      plan_type: string
      version: number
      parent_id: string | null
      saved: boolean
      created_at: string | null
      request: PlanRequest | null
    }>
  } | null
}

/** One FoodChat conversation as the list shows it: how it went, not what was said. */
export interface ConversationRow {
  conversation_id: string
  started_at: string | null
  ended_at: string | null
  duration_seconds: number | null
  turns: number
  failed_turns: number
  busy_turns: number
  plans_generated: number
  plans_refined: number
  plans_saved: number
  /** The intents FoodChat read, in order, runs collapsed; a failed turn is its outcome. */
  path: JourneyStep[]
  intents: string[]
  avg_latency_ms: number | null
  max_latency_ms: number | null
  /** References of the visits it happened in. */
  visits: string[]
  who: 'guest' | 'signed_in'
  /** Only where the person agreed to be identified. */
  user_id: string | null
  llm_calls: number
  cost_usd: number
  rated_up: number
  rated_down: number
  down_reasons: string[]
}

export interface ConversationList extends Window {
  total: number
  offset: number
  limit: number
  totals: {
    conversations: number
    turns: number
    failed_turns: number
    plans_generated: number
    plans_saved: number
    with_a_plan: number
    with_a_saved_plan: number
    with_a_failed_turn: number
    by_guests: number
    rated_down: number
    median_latency_ms: number | null
  }
  /** What FoodChat read turns as in the period, for the intent filter. */
  intents: Array<{ intent: string, conversations: number, turns: number }>
  conversations: ConversationRow[]
}

export interface ConversationFilters extends RangeBounds {
  days?: number
  limit?: number
  offset?: number
  intent?: string
  /** failed | plans | no_plan | saved | rated_down */
  outcome?: string
  /** guests | signed_in */
  who?: string
  /** A conversation id, or the reference of a visit it happened in. */
  search?: string
  minTurns?: number
}

/** What a finished download was, for the button that started it. */
export interface DownloadResult {
  ok: boolean
  filename: string
  /** How many rows matched in all, when the export says (`X-Total-Count`). */
  total: number | null
  /** The file's text, for a caller that wants to count what it got. */
  size: number
}

export interface SessionSummary {
  session_id: string
  started_at: string | null
  ended_at: string | null
  events: number
  events_by_type: Record<string, number>
  questions_asked: number
  chat_turns: number
  /** FoodChat conversations touched in this session. Absent from older APIs. */
  conversations?: number
  meal_plans_generated: number
  meal_plans_refined?: number
  meal_plans_saved: number
  /** Absent from an API older than the journey report. */
  journey?: SessionJourney
  /** Absent from an API older than the session story. */
  story?: SessionStory
  recipes_viewed: number
  searches: number
  searches_with_no_results: number
  feedback_given: number
  /** The feedback rows themselves, not just the count. */
  feedback: FeedbackRow[]
  /** Every search this session ran, with the outcome of each. */
  searches_performed: Array<{
    occurred_at: string | null
    surface: string | null
    query: string | null
    results: number | null
    zero_result: boolean
    relaxed: boolean
    lexical_fallback: boolean
    latency_ms: number | null
  }>
  llm_calls: number
  total_tokens: number
  cost_usd: number
  /** The individual model calls, so a costly session can be explained rather
   *  than only totalled. `cost_usd` is null where the model has no known
   *  rate — render that as unpriced, never as $0.00. */
  llm_calls_detail: Array<{
    occurred_at: string | null
    app: string | null
    feature: string | null
    model: string | null
    input_tokens: number | null
    output_tokens: number | null
    total_tokens: number | null
    cost_usd: number | null
    latency_ms: number | null
    trace_id: string | null
  }>
  /** Who the session belonged to. Usually empty under opt-in consent; the
   *  counts above hold either way, because none of them needed an identity. */
  users: Array<{
    user_id: string | null
    member_id: string | null
    member_ids?: string[]
    events: number
    /** The consenting person's name — a full name, else their username, else
     *  their short id. `resolved` says which, so a page can style a fallback
     *  differently from a real name without string-matching. */
    display_name?: string
    username?: string | null
    household_name?: string | null
    resolved?: boolean
  }>
  apps: Array<{ app: string, events: number }>
  duration_seconds: number | null
  errors: number
  server_errors: number
  slowest_request_ms: number | null
  /** Distinct people the session could be attributed to — zero when nobody in
   *  it had consented to being named. The counts above hold either way. */
  identified_users: number
  timeline: Array<{
    occurred_at: string | null
    event_type: string
    app: string
    route: string | null
    status: number | null
    duration_ms: number | null
    /** Seconds of silence before this action. Null on the first one. */
    gap_seconds: number | null
    props: Record<string, unknown>
  }>
  timeline_truncated: boolean
  /** Actions in the whole session, so the page can say "100 of 4,312" rather
   *  than a silent "truncated" note with no way to reach action 101. */
  timeline_total: number
  timeline_offset: number
  timeline_limit: number
}

export interface RoutePerfRow {
  route: string
  app: string
  requests: number
  errors: number
  server_errors: number
  error_rate: number
  p50_ms: number | null
  p95_ms: number | null
  max_ms: number | null
}

export interface RoutePerformance extends Window {
  routes: RoutePerfRow[]
  slowest: RoutePerfRow[]
  most_errors: RoutePerfRow[]
  by_status: Array<{ status: number | null, count: number }>
}

export interface SurfaceQuality {
  surface: string
  searches: number
  zero_result: number
  zero_result_rate: number
  relaxed: number
  p95_ms: number | null
}

export interface SearchQuality extends Window {
  searches: number
  zero_result: number
  zero_result_rate: number
  relaxed: number
  relaxed_rate: number
  lexical_fallback: number
  p50_ms: number | null
  p95_ms: number | null
  by_surface: SurfaceQuality[]
  /** Queries that only returned anything because constraints were loosened —
   *  a near-miss in the catalogue, not a success. */
  rescued_by_relaxing: Array<{ query: string, searches: number }>
}

export interface FeedbackTargetRow {
  /** The dish or article by name. Absent when it could not be resolved, and
   *  the caller falls back to the id. */
  title?: string | null
  target_type: string
  target_id: string
  app: string
  feedback: number
  negative: number
  negative_rate: number
  last_seen: string | null
}

export interface FunnelStage {
  stage: string
  events: number
  sessions: number
  rate: number
}

// --- Real user monitoring ---------------------------------------------------

export interface ClientSessionRow {
  session_id: string
  /**
   * Whether the browser sent a device record. Most visits have none (browser
   * recording was off, or blocked) and are listed from what they did alone,
   * with every device field null. Absent from an API that listed only visits
   * with a device record.
   */
  has_device?: boolean
  started_at: string | null
  last_seen_at: string | null
  user_id: string | null
  member_id: string | null
  is_guest: boolean
  app: string | null
  client: string | null
  release: string | null
  browser: string | null
  browser_version: string | null
  os: string | null
  os_version: string | null
  device_type: string | null
  is_bot: boolean
  screen: string | null
  viewport: string | null
  screen_w: number | null
  screen_h: number | null
  viewport_w: number | null
  viewport_h: number | null
  device_pixel_ratio: number | null
  color_scheme: string | null
  reduced_motion: boolean | null
  /** A network, never an address: IPv4 is truncated to /24 and IPv6 to /48. */
  ip_prefix: string | null
  country: string | null
  timezone: string | null
  connection: string | null
  locale: string | null
  events: number
  errors: number
  pages: number
  failed_requests?: number
  duration_seconds?: number | null
  /** What the session did, counted per product. Absent from older APIs. */
  did?: {
    chat_turns: number
    meal_plans_generated: number
    meal_plans_saved: number
    questions_asked: number
    recipes_viewed: number
    searches: number
    apps: string[]
    // How it went. Absent from an API older than the session story.
    rated_up?: number
    rated_down?: number
    /** The reason or comment left with up to two of the negative ratings. */
    down_reasons?: string[]
    frustrated_clicks?: number
    failed_turns?: number
  }
}

export interface SessionBoard extends Window {
  total: number
  /** Of `total`, the visits with no device record. Absent from older APIs. */
  without_device?: number
  /** Crawlers, excluded from every figure here unless explicitly included. */
  bots: number
  offset: number
  limit: number
  sessions: ClientSessionRow[]
  by_device: Array<{ device_type: string, sessions: number, users: number }>
  by_browser: Array<{ browser: string, sessions: number, users: number }>
  by_os: Array<{ os: string, sessions: number, users: number }>
  by_country: Array<{ country: string, sessions: number, users: number }>
  viewports: {
    phone: number, tablet: number, laptop: number, desktop: number
    median_width: number | null
  }
}

/** How conversations, questions and searches unfold across a period. */
export interface JourneyReport extends Window {
  foodchat: {
    conversations: number
    turns: number
    median_turns: number | null
    p90_turns: number | null
    failed_turns: number
    busy_turns: number
    with_plan: number
    plans_generated: number
    plans_refined: number
    plans_saved: number
    conversations_saved: number
    /** Of conversations that produced a plan, the share that kept one. */
    save_rate: number
    sessions_linked: number
    truncated: boolean
    paths: Array<{
      path: JourneyStep[]
      more: boolean
      conversations: number
      saved: number
      share: number
    }>
    entries: Array<{ step: string, conversations: number, share: number }>
    exits: Array<{ step: string, conversations: number, share: number, avg_turns: number }>
    transitions: Array<{ from: string, to: string, count: number }>
    plans_per_conversation: Array<{ bucket: string, count: number }>
    plans_per_session: Array<{ bucket: string, count: number }>
  }
  foodscholar: {
    questions: number
    answered: number
    from_cache: number
    sessions: number
    median_per_session: number | null
    follow_up_sessions: number
    follow_up_rate: number
    citation_sessions: number
    citation_rate: number
    rated: number
    rated_negative: number
    by_mode: Array<{ mode: string, count: number }>
  }
  recipes: {
    searches: number
    found_nothing: number
    zero_result_rate: number
    loosened: number
    sessions: number
    searched_again: number
    searched_again_rate: number
    opened_after_search: number
    opened_after_search_rate: number
    favourited_sessions: number
    assistant_lookups: number
    assistant_lookups_empty: number
  }
}

export interface SessionBoardFilters {
  days?: number
  since?: string
  until?: string
  limit?: number
  offset?: number
  userId?: string
  deviceType?: string
  browser?: string
  os?: string
  country?: string
  hasErrors?: boolean
  search?: string
  includeBots?: boolean
  /** Only sessions that used this product: foodchat | foodscholar | recipewrangler | catalog. */
  app?: string
  /** Only sessions that did this: plans | saved_plans | chat | questions | searches | recipes. */
  activity?: string
}

export interface ErrorGroupRow {
  fingerprint: string
  first_seen_at: string | null
  last_seen_at: string | null
  app: string | null
  kind: string | null
  name: string | null
  message: string | null
  culprit: string | null
  occurrences: number
  sessions: number
  users: number
  status: string
  first_release: string | null
  last_release: string | null
  resolved_at: string | null
  resolved_by: string | null
  notes: string | null
}

export interface ClientErrorRow {
  id: number
  occurred_at: string | null
  request_id: string | null
  client_session_id: string | null
  user_id: string | null
  app: string
  release: string | null
  fingerprint: string
  kind: string
  name: string | null
  message: string | null
  culprit: string | null
  stack: string | null
  url_path: string | null
  line_no: number | null
  col_no: number | null
  handled: boolean
  breadcrumbs: Array<Record<string, unknown>>
  context: Record<string, unknown>
  browser: string | null
  os: string | null
  device_type: string | null
  /** On a session's device tab: how often this same error happened there. */
  repeats?: number
  last_occurred_at?: string | null
}

export interface ErrorReport extends Window {
  total_groups: number
  groups: ErrorGroupRow[]
  occurrences: number
  sessions_affected: number
  distinct_errors: number
  unhandled: number
  unhandled_rate: number
  /** First seen inside this window — the ones that point at a recent deploy. */
  new_groups: number
  daily: Array<{ day: string, errors: number, sessions: number }>
  by_browser: Array<{ browser: string, errors: number }>
}

export interface ErrorDetail {
  group: ErrorGroupRow
  occurrences: ClientErrorRow[]
  by_browser: Array<{ value: string, count: number }>
  by_os: Array<{ value: string, count: number }>
  by_device: Array<{ value: string, count: number }>
  by_path: Array<{ value: string, count: number }>
  by_release: Array<{ value: string, count: number }>
  daily: Array<{ day: string, errors: number }>
}

export interface HeatmapCell {
  x: number
  y: number
  clicks: number
  rage: number
  dead: number
  /** Already divided by the busiest cell, so nothing has to find the max. */
  intensity: number
}

export interface ClickMap extends Window {
  path: string
  /**
   * Real addresses this route pattern was seen at, newest first.
   *
   * The map is drawn over the page it describes, and a pattern like
   * `/recipes/[id]` cannot be opened. Several are offered because the newest
   * visit may have been to something since deleted.
   */
  example_paths: string[]
  /** Clicks per named part of the page; `area` null is the unmarked rest. */
  areas?: Array<{ area: string | null, clicks: number, sessions: number, rage: number, dead: number }>
  grid: number
  /** Rows of the grid, which follow the page's shape when asked to. Absent
   *  from an older API, where the grid is square. */
  rows?: number
  /** Positioned clicks per screen size, whichever size is selected. Absent
   *  from an older API. */
  by_device?: { phone: number, tablet: number, desktop: number }
  /** The median window these clicks were made in; the page behind the map is
   *  laid out at this size. Absent from an older API. */
  viewport?: { width: number | null, height: number | null }
  clicks: number
  sessions: number
  rage_clicks: number
  dead_clicks: number
  median_scroll_depth: number | null
  peak: number
  cells: HeatmapCell[]
  elements: Array<{
    element_key: string | null
    /** What the control calls itself. Null for clicks recorded before capture. */
    element_label: string | null
    element_role: string | null
    /** The named part of the page it sits in. */
    area?: string | null
    clicks: number
    sessions: number
    rage: number
    dead: number
    /** Where the control sits, averaged over its clicks — same ten-thousandths
     *  scale as the cells, so the map can label its hot regions. */
    x_pct: number | null
    y_pct: number | null
  }>
  scroll_depth: {
    measured: number
    reached_25: number
    reached_50: number
    reached_75: number
    reached_bottom: number
  }
}

export interface InteractionOverview extends Window {
  pages: Array<{
    path: string
    clicks: number
    sessions: number
    rage: number
    dead: number
    median_scroll_depth: number | null
  }>
  frustration: Array<{
    path: string
    element_key: string | null
    /** Only a control's own name; absent from older APIs. */
    element_label?: string | null
    element_role?: string | null
    /** The named part of the page, from `data-rum-region`. */
    area?: string | null
    kind: string
    count: number
    sessions: number
  }>
}

export interface VitalSummary {
  samples: number
  p50: number | null
  /** The figure the web-vitals standard is judged on. */
  p75: number | null
  p95: number | null
  good_rate: number
  poor_rate: number
}

export interface VitalsReport extends Window {
  by_metric: Array<VitalSummary & { metric: string }>
  by_device: Array<VitalSummary & { metric: string, device_type: string }>
  by_path: Array<VitalSummary & { path: string, metric: string }>
}

export interface SessionDevice {
  device: ClientSessionRow | null
  errors: ClientErrorRow[]
  /**
   * Batches of its own recording the browser could not deliver. Not an error
   * of the product: it means this visit's page views are incomplete.
   */
  undelivered_batches?: number
  vitals: Array<{ metric: string, path: string, value: number, rating: string | null }>
  /** Rage and dead clicks: the clearest frustration signal recorded. */
  frustration: Array<{
    kind: string
    path: string
    element_key: string | null
    clicks: number
    element_label?: string | null
    element_role?: string | null
    area?: string | null
  }>
}

export interface EngagementPatterns extends Window {
  by_hour: Array<{ hour: number, events: number, sessions: number }>
  by_weekday: Array<{ weekday: number, label: string, events: number, sessions: number }>
  busiest_hour: number | null
  session_depth: {
    sessions: number
    median_actions: number | null
    p90_actions: number | null
    max_actions: number | null
    buckets: Array<{ label: string, sessions: number }>
    bounce_rate: number
  }
  retention: {
    identified_users: number
    new_users: number
    returning_users: number
    returning_rate: number
  }
}

export interface ContentReport extends Window {
  qa: {
    asked: number
    answered: number
    unanswered: number
    answer_rate: number
    persist_failed: number
    cache_hits: number
    cache_hit_rate: number
    with_retrieval: number
    retrieval_rate: number
    avg_confidence: number | null
    avg_articles: number | null
    by_mode: Array<{ value: string, count: number }>
    by_language: Array<{ value: string, count: number }>
    by_model: Array<{ value: string, count: number }>
  }
  chat: {
    turns: number
    by_intent: Array<{ value: string, count: number }>
    p50_ms: number | null
    p95_ms: number | null
  }
  pages: Array<{ path: string, views: number, sessions: number }>
  entry_pages: Array<{ path: string, sessions: number }>
  search_cache: { searches: number, from_cache: number, cache_hit_rate: number }
}

export interface FeedbackQuality extends Window {
  by_kind: Array<{
    rating_kind: string
    feedback: number
    negative: number
    negative_rate: number
    /** False for A/B preference, where neither answer is a complaint. */
    can_be_negative: boolean
    avg_score: number | null
  }>
  reasons: Array<{ reason: string, count: number, negative: number }>
  by_source: Array<{ source: string, count: number }>
  daily: Array<{ day: string, feedback: number, negative: number, avg_score: number | null }>
  score: { responses: number, mean: number | null, median: number | null, scale: string }
  backlog: Array<{ status: string, count: number }>
  oldest_untriaged: string | null
}

export interface SearchFilterReport extends Window {
  facets: Array<{
    facet: string
    searches: number
    zero_result: number
    zero_result_rate: number
  }>
  searches: number
  unfiltered: number
  filtered_rate: number
  avg_facets_when_filtered: number | null
  recovery: {
    empty_first_pass: number
    rescued: number
    recovery_rate: number
    true_misses: number
  }
  empty_combinations: Array<{ filters: string, searches: number }>
}

export interface AudienceReport extends Window {
  by_client: Array<{ value: string, events: number, sessions: number }>
  /** Where events with no client label come from. Absent from older APIs. */
  unattributed_routes?: Array<{ route: string, event_type: string, events: number }>
  by_locale: Array<{ value: string, events: number, sessions: number }>
  by_role: Array<{ role: string, users: number, events: number }>
  guest_events: number
  signed_in_events: number
  households: number
  clock_skew: { events_over_5min: number, worst_seconds: number | null }
}

export interface ReviewSummary extends Window {
  reviews: number
  by_verdict: Array<{ verdict: string, count: number, share: number }>
  by_reviewer: Array<{
    reviewer_id: string
    reviewer_name: string | null
    reviews: number
    targets: number
    last_review: string | null
  }>
  by_target_type: Array<{ target_type: string, reviews: number, targets: number }>
  tags: Array<{ tag: string, count: number }>
  agreement: {
    targets_reviewed: number
    reviewed_more_than_once: number
    disagreements: number
    disagreement_rate: number
  }
}

export interface RecorderHealth {
  enabled: boolean
  running: boolean
  queue_depth: number
  queue_max: number
  settings: Record<string, unknown>
  stats: Record<string, unknown>
}

const emptyWindow = (days: number): Window => ({ days, since: '', until: '' })

const emptyTotals = (): PeriodTotals => ({
  events: 0, active_users: 0, sessions: 0, searches: 0,
  searches_with_no_results: 0, zero_result_rate: 0,
  feedback: 0, feedback_negative: 0, negative_feedback_rate: 0, cost_usd: 0
})

export const emptyOverview = (days = 7): Overview => ({
  ...emptyWindow(days),
  previous: emptyTotals(),
  consent: { mode: 'opt_in', consented_users: 0 },
  events: 0, active_users: 0, sessions: 0, guest_sessions: 0,
  events_by_app: [], daily: [],
  searches: 0, searches_with_no_results: 0, zero_result_rate: 0,
  feedback: 0, feedback_new: 0, feedback_negative: 0, negative_feedback_rate: 0,
  llm_calls: 0, total_tokens: 0, cost_usd: 0
})

/**
 * Bumped every time a fetcher swallows a failure.
 *
 * The fetchers return an empty result on failure so a page renders rather than
 * throws. That leaves the page unable to tell an outage from a quiet week —
 * the same pixels for both. Rather than change every fetcher's return type,
 * each failure increments this, and `useInsightsLoad` reads it across a load
 * to know which of the two it is looking at.
 */
export const lastInsightsFailure = ref(0)

/**
 * The custom-range bounds as query parameters, or nothing.
 *
 * Every report on the gateway accepts `since`/`until` alongside `days`, and the
 * range picker has produced them since it gained a Custom tab — but the client
 * methods only ever sent `days`, so picking a custom range was cosmetic: the
 * picker showed March, the numbers were the last seven days. Threaded here once
 * so no fetcher can forget it again.
 */
export interface RangeBounds {
  since?: string
  until?: string
}

function rangeQuery(bounds?: RangeBounds): string {
  if (!bounds) return ''
  const parts: string[] = []
  if (bounds.since) parts.push(`since=${encodeURIComponent(bounds.since)}`)
  if (bounds.until) parts.push(`until=${encodeURIComponent(bounds.until)}`)
  return parts.length ? `&${parts.join('&')}` : ''
}

/**
 * Whether a failure was "this does not exist" rather than "the API is down".
 *
 * A 404 on a by-id read is an ordinary outcome: a session was pruned, a link
 * is stale, an error group was trimmed by retention. It must not be counted
 * as an outage — a page that says "could not be loaded" for a missing record
 * sends somebody to check the gateway for a fault that is not there.
 */
function isNotFound(error: unknown): boolean {
  return (error as { status?: number } | null)?.status === 404
}

/** In-flight and finished conversation reads, by FoodChat conversation id. */
const conversationReads = new Map<string, Promise<ConversationReview | null>>()

class InsightsApiService {
  private readonly basePath = '/analytics'

  async getOverview(days = 7, bounds?: RangeBounds): Promise<Overview> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(`${this.basePath}/overview?days=${days}${rangeQuery(bounds)}`)
      return asResult<Overview>(payload, emptyOverview(days))
    } catch {
      lastInsightsFailure.value++
      return emptyOverview(days)
    }
  }

  /** What is worth acting on, with the page that acts on it. */
  async getAttention(days = 7, bounds?: RangeBounds): Promise<AttentionItem[]> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(`${this.basePath}/attention?days=${days}${rangeQuery(bounds)}`)
      return unwrap<AttentionItem[]>(payload, 'items', [])
    } catch {
      lastInsightsFailure.value++
      return []
    }
  }

  async getTrending(days = 7, limit = 20, bounds?: RangeBounds): Promise<{ top: TrendingRow[], rising: TrendingRow[] }> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/queries/trending?days=${days}&limit=${limit}${rangeQuery(bounds)}`
      )
      return {
        top: unwrap<TrendingRow[]>(payload, 'top', []),
        rising: unwrap<TrendingRow[]>(payload, 'rising', [])
      }
    } catch {
      lastInsightsFailure.value++
      return { top: [], rising: [] }
    }
  }

  async getZeroResult(
    days = 7,
    limit = 20,
    bounds?: RangeBounds,
    offset = 0
  ): Promise<{ queries: ZeroResultRow[], total: number, offset: number }> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/queries/zero-result?days=${days}&limit=${limit}&offset=${offset}${rangeQuery(bounds)}`
      )
      return {
        queries: unwrap<ZeroResultRow[]>(payload, 'queries', []),
        total: unwrap<number>(payload, 'total', 0),
        offset: unwrap<number>(payload, 'offset', 0)
      }
    } catch {
      lastInsightsFailure.value++
      return { queries: [], total: 0, offset: 0 }
    }
  }

  async getUsers(
    days = 30,
    limit = 50,
    bounds?: RangeBounds,
    offset = 0
  ): Promise<{
    users: UserRow[]
    total: number
    offset: number
    /** How the time figures were arrived at. Carried through so a page can
     *  quote the real idle gap rather than hardcoding one that drifts. */
    time_basis?: TimeBasis
  }> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/users?days=${days}&limit=${limit}&offset=${offset}${rangeQuery(bounds)}`
      )
      return {
        users: unwrap<UserRow[]>(payload, 'users', []),
        total: unwrap<number>(payload, 'total', 0),
        offset: unwrap<number>(payload, 'offset', 0),
        time_basis: unwrap<TimeBasis | undefined>(payload, 'time_basis', undefined)
      }
    } catch {
      lastInsightsFailure.value++
      return { users: [], total: 0, offset: 0 }
    }
  }

  async getLlmUsage(days = 30, bounds?: RangeBounds): Promise<{
    by_model: UsageRow[]
    by_app: UsageRow[]
    by_feature: UsageRow[]
    by_user: UsageRow[]
    by_provider: UsageRow[]
    pricing: PricingCoverage | null
    daily: Array<{ day: string, total_tokens: number, cost_usd: number }>
  }> {
    const empty = {
      by_model: [], by_app: [], by_feature: [], by_user: [], by_provider: [],
      pricing: null, daily: []
    }
    try {
      const payload = await wisefoodRestApi.get<unknown>(`${this.basePath}/llm-usage?days=${days}${rangeQuery(bounds)}`)
      return {
        by_model: unwrap(payload, 'by_model', []),
        by_app: unwrap(payload, 'by_app', []),
        by_feature: unwrap(payload, 'by_feature', []),
        by_user: unwrap(payload, 'by_user', []),
        by_provider: unwrap(payload, 'by_provider', []),
        pricing: unwrap<PricingCoverage | null>(payload, 'pricing', null),
        daily: unwrap(payload, 'daily', [])
      }
    } catch {
      lastInsightsFailure.value++
      return empty
    }
  }

  async getFeedback(params: {
    limit?: number
    offset?: number
    status?: string
    app?: string
    negativeOnly?: boolean
    /** Narrow to one rated thing, so a curator sees the reports on the recipe
     *  they have open rather than the whole platform's inbox. */
    targetType?: string
    targetId?: string
  } = {}): Promise<{ total: number, items: FeedbackRow[], failed: boolean }> {
    try {
      const query = new URLSearchParams({
        limit: String(params.limit ?? 50),
        offset: String(params.offset ?? 0)
      })
      if (params.status) query.set('status', params.status)
      if (params.app) query.set('app', params.app)
      if (params.negativeOnly) query.set('negative_only', 'true')
      if (params.targetType) query.set('target_type', params.targetType)
      if (params.targetId) query.set('target_id', params.targetId)
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/feedback/inbox?${query.toString()}`
      )
      return {
        total: unwrap<number>(payload, 'total', 0),
        items: unwrap<FeedbackRow[]>(payload, 'items', []),
        failed: false
      }
    } catch {
      lastInsightsFailure.value++
      // Said outright, not inferred: an empty inbox and an unreachable one are
      // different facts, and on a curation page they lead to opposite actions.
      return { total: 0, items: [], failed: true }
    }
  }

  /** Move one item through new -> triaged -> resolved. Returns success. */
  async setFeedbackStatus(id: number, status: string): Promise<boolean> {
    try {
      await wisefoodRestApi.patch(`${this.basePath}/feedback/${id}/status`, { status })
      return true
    } catch {
      lastInsightsFailure.value++
      return false
    }
  }

  async getExpertActivity(days = 30, limit = 100, bounds?: RangeBounds): Promise<{
    by_actor: Array<{ user_id: string | null, action: string, count: number, last_seen: string | null }>
    recent: Array<Record<string, unknown>>
  }> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/expert-activity?days=${days}&limit=${limit}${rangeQuery(bounds)}`
      )
      return {
        by_actor: unwrap(payload, 'by_actor', []),
        recent: unwrap(payload, 'recent', [])
      }
    } catch {
      lastInsightsFailure.value++
      return { by_actor: [], recent: [] }
    }
  }

  async getSession(
    sessionId: string,
    timeline: { limit?: number, offset?: number } = {}
  ): Promise<SessionSummary | null> {
    try {
      const query = new URLSearchParams({
        timeline_limit: String(timeline.limit ?? 100),
        timeline_offset: String(timeline.offset ?? 0)
      })
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/sessions/${encodeURIComponent(sessionId)}?${query.toString()}`
      )
      return asResult<SessionSummary | null>(payload, null)
    } catch (error) {
      // Missing is not broken: a stale link and a dead gateway must not read
      // the same. Only the latter is a failure.
      if (!isNotFound(error)) lastInsightsFailure.value++
      return null
    }
  }

  /**
   * The exchange a rating was about. On demand, one at a time: it is a call to
   * the service that holds the conversation, and the gateway records the read.
   * A failure is the caller's to show in place; it does not fail the page.
   */
  async getFeedbackContext(feedbackId: number): Promise<FeedbackContext | null> {
    try {
      return asResult<FeedbackContext | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/feedback/${feedbackId}/context`),
        null
      )
    } catch {
      return null
    }
  }

  /** One FoodChat plan's dishes, scores and checks. On demand, like the above. */
  async getPlanReview(planId: string): Promise<PlanReview | null> {
    try {
      return asResult<PlanReview | null>(
        await wisefoodRestApi.get<unknown>(
          `${this.basePath}/foodchat/plans/${encodeURIComponent(planId)}`
        ),
        null
      )
    } catch {
      return null
    }
  }

  /**
   * One FoodChat conversation, turn by turn. Several turns of a session share
   * a conversation, so one read serves them all: kept per id for the page's
   * life (each read is recorded as expert activity, so it is not repeated).
   */
  getConversation(conversationId: string): Promise<ConversationReview | null> {
    const cached = conversationReads.get(conversationId)
    if (cached) return cached
    const read = (async () => {
      try {
        const result = asResult<ConversationReview | null>(
          await wisefoodRestApi.get<unknown>(
            `${this.basePath}/foodchat/conversations/${encodeURIComponent(conversationId)}`
          ),
          null
        )
        // Only a conversation that came back is kept; "FoodChat did not
        // answer" should be tried again on the next open.
        if (!result?.available) conversationReads.delete(conversationId)
        return result
      } catch {
        conversationReads.delete(conversationId)
        return null
      }
    })()
    conversationReads.set(conversationId, read)
    return read
  }

  /** The query string of a conversations list, shared by the list and its exports. */
  private conversationQuery(filters: ConversationFilters): string {
    const query = new URLSearchParams({ days: String(filters.days ?? 30) })
    if (filters.limit !== undefined) query.set('limit', String(filters.limit))
    if (filters.offset) query.set('offset', String(filters.offset))
    if (filters.since) query.set('since', filters.since)
    if (filters.until) query.set('until', filters.until)
    if (filters.intent) query.set('intent', filters.intent)
    if (filters.outcome) query.set('outcome', filters.outcome)
    if (filters.who) query.set('who', filters.who)
    if (filters.search) query.set('search', filters.search)
    if (filters.minTurns) query.set('min_turns', String(filters.minTurns))
    return query.toString()
  }

  /** FoodChat conversations in a period, one row each, newest first. */
  async getConversations(filters: ConversationFilters = {}): Promise<ConversationList | null> {
    try {
      return asResult<ConversationList | null>(
        await wisefoodRestApi.get<unknown>(
          `${this.basePath}/foodchat/conversations?${this.conversationQuery({ limit: 50, ...filters })}`
        ),
        null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  /**
   * Where a conversations export lives, relative to the API: `csv` is the
   * list (no words), `jsonl` is each conversation with what was said.
   */
  conversationsExportPath(kind: 'csv' | 'jsonl', filters: ConversationFilters = {}): string {
    return `${this.basePath}/foodchat/conversations.${kind}?${this.conversationQuery(filters)}`
  }

  /** The same address in full, to show somebody who will call it from a script. */
  apiUrl(path: string): string {
    return `${getWisefoodRestApiUrl()}${path}`
  }

  /**
   * Fetch a file from the API and hand it to the browser as a download.
   *
   * Every export sits behind a bearer token, and a link cannot carry one: the
   * console's "Export CSV" buttons were plain links and each answered
   * "Bearer token is missing". So the file is fetched like any other request
   * and saved from memory. Exports are capped server-side (a thousand rows,
   * five hundred conversations), which is what makes that reasonable.
   */
  async download(path: string, fallbackName: string): Promise<DownloadResult> {
    const failed = { ok: false, filename: fallbackName, total: null, size: 0 }
    try {
      const response = await wisefoodRestApi.getStream(path, { headers: { Accept: '*/*' } })
      const blob = await response.blob()
      const named = /filename="?([^";]+)"?/i.exec(response.headers.get('content-disposition') ?? '')
      const filename = named?.[1] || fallbackName
      const total = Number(response.headers.get('x-total-count'))
      saveBlob(blob, filename)
      return {
        ok: true,
        filename,
        total: Number.isFinite(total) && response.headers.has('x-total-count') ? total : null,
        size: blob.size
      }
    } catch {
      return failed
    }
  }

  async getRecentSessions(limit = 50, days = 30): Promise<Array<{
    session_id: string, started_at: string | null, ended_at: string | null
    events: number, user_id: string | null
  }>> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/sessions?limit=${limit}&days=${days}`
      )
      return unwrap(payload, 'sessions', [])
    } catch {
      lastInsightsFailure.value++
      return []
    }
  }

  /** Latency and error rate per route. The operational half of the console. */
  async getPerformance(days = 7, limit = 25, bounds?: RangeBounds): Promise<RoutePerformance | null> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/performance?days=${days}&limit=${limit}${rangeQuery(bounds)}`
      )
      return asResult<RoutePerformance | null>(payload, null)
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getSearchQuality(days = 7, bounds?: RangeBounds): Promise<SearchQuality | null> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/search-quality?days=${days}${rangeQuery(bounds)}`
      )
      return asResult<SearchQuality | null>(payload, null)
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getFunnel(days = 7, bounds?: RangeBounds): Promise<FunnelStage[]> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(`${this.basePath}/funnel?days=${days}${rangeQuery(bounds)}`)
      return unwrap<FunnelStage[]>(payload, 'stages', [])
    } catch {
      lastInsightsFailure.value++
      return []
    }
  }

  /** Which specific recipes, articles and answers draw complaints. */
  async getFeedbackTargets(
    days = 30,
    limit = 25,
    bounds?: RangeBounds,
    offset = 0
  ): Promise<{ targets: FeedbackTargetRow[], total: number, offset: number }> {
    try {
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/feedback/targets?days=${days}&limit=${limit}&offset=${offset}${rangeQuery(bounds)}`
      )
      return {
        targets: unwrap<FeedbackTargetRow[]>(payload, 'targets', []),
        total: unwrap<number>(payload, 'total', 0),
        offset: unwrap<number>(payload, 'offset', 0)
      }
    } catch {
      lastInsightsFailure.value++
      return { targets: [], total: 0, offset: 0 }
    }
  }

  // --- Real user monitoring ------------------------------------------------

  /** Sessions with the device each ran on. Every column is filterable. */
  async getSessionBoard(filters: SessionBoardFilters = {}): Promise<SessionBoard | null> {
    try {
      const query = new URLSearchParams({
        days: String(filters.days ?? 7),
        limit: String(filters.limit ?? 50),
        offset: String(filters.offset ?? 0)
      })
      if (filters.userId) query.set('user_id', filters.userId)
      if (filters.deviceType) query.set('device_type', filters.deviceType)
      if (filters.browser) query.set('browser', filters.browser)
      if (filters.os) query.set('os', filters.os)
      if (filters.country) query.set('country', filters.country)
      if (filters.hasErrors !== undefined) query.set('has_errors', String(filters.hasErrors))
      if (filters.search) query.set('search', filters.search)
      if (filters.includeBots) query.set('include_bots', 'true')
      if (filters.app) query.set('app', filters.app)
      if (filters.activity) query.set('activity', filters.activity)
      if (filters.since) query.set('since', filters.since)
      if (filters.until) query.set('until', filters.until)
      return asResult<SessionBoard | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/board?${query.toString()}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getSessionDevice(sessionId: string): Promise<SessionDevice | null> {
    try {
      return asResult<SessionDevice | null>(
        await wisefoodRestApi.get<unknown>(
          `${this.basePath}/sessions/${encodeURIComponent(sessionId)}/device`
        ),
        null
      )
    } catch (error) {
      // Missing is not broken: a stale link and a dead gateway must not read
      // the same. Only the latter is a failure.
      if (!isNotFound(error)) lastInsightsFailure.value++
      return null
    }
  }

  async getErrors(params: {
    days?: number, limit?: number, status?: string, app?: string
  } = {}): Promise<ErrorReport | null> {
    try {
      const query = new URLSearchParams({
        days: String(params.days ?? 7),
        limit: String(params.limit ?? 50)
      })
      if (params.status) query.set('status', params.status)
      if (params.app) query.set('app', params.app)
      return asResult<ErrorReport | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/errors?${query.toString()}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getError(fingerprint: string, limit = 25): Promise<ErrorDetail | null> {
    try {
      return asResult<ErrorDetail | null>(
        await wisefoodRestApi.get<unknown>(
          `${this.basePath}/errors/${encodeURIComponent(fingerprint)}?limit=${limit}`
        ),
        null
      )
    } catch (error) {
      // Missing is not broken: a stale link and a dead gateway must not read
      // the same. Only the latter is a failure.
      if (!isNotFound(error)) lastInsightsFailure.value++
      return null
    }
  }

  /** Move a failure through new -> acknowledged -> resolved. Returns success. */
  async setErrorStatus(fingerprint: string, status: string): Promise<boolean> {
    try {
      await wisefoodRestApi.patch(
        `${this.basePath}/errors/${encodeURIComponent(fingerprint)}/status`, { status }
      )
      return true
    } catch {
      lastInsightsFailure.value++
      return false
    }
  }

  async getInteractions(days = 30, limit = 25, bounds?: RangeBounds): Promise<InteractionOverview | null> {
    try {
      return asResult<InteractionOverview | null>(
        await wisefoodRestApi.get<unknown>(
          `${this.basePath}/interactions?days=${days}&limit=${limit}${rangeQuery(bounds)}`
        ),
        null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  /** One page's click map. `path` is a route pattern, not a URL. */
  async getHeatmap(params: {
    path: string
    days?: number
    grid?: number
    deviceType?: string
    since?: string
    until?: string
    rows?: number
  }): Promise<ClickMap | null> {
    try {
      const query = new URLSearchParams({
        path: params.path,
        days: String(params.days ?? 30),
        grid: String(params.grid ?? 40)
      })
      if (params.deviceType) query.set('device_type', params.deviceType)
      if (params.rows) query.set('rows', String(params.rows))
      if (params.since) query.set('since', params.since)
      if (params.until) query.set('until', params.until)
      return asResult<ClickMap | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/heatmap?${query.toString()}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getVitals(days = 7, limit = 25, bounds?: RangeBounds): Promise<VitalsReport | null> {
    try {
      return asResult<VitalsReport | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/vitals?days=${days}&limit=${limit}${rangeQuery(bounds)}`),
        null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getPatterns(days = 30, bounds?: RangeBounds): Promise<EngagementPatterns | null> {
    try {
      return asResult<EngagementPatterns | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/patterns?days=${days}${rangeQuery(bounds)}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getJourneys(days = 30, bounds?: RangeBounds): Promise<JourneyReport | null> {
    try {
      return asResult<JourneyReport | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/journeys?days=${days}${rangeQuery(bounds)}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getContent(days = 7, limit = 20, bounds?: RangeBounds): Promise<ContentReport | null> {
    try {
      return asResult<ContentReport | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/content?days=${days}&limit=${limit}${rangeQuery(bounds)}`),
        null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getFeedbackQuality(days = 30, bounds?: RangeBounds): Promise<FeedbackQuality | null> {
    try {
      return asResult<FeedbackQuality | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/feedback/quality?days=${days}${rangeQuery(bounds)}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getSearchFilters(days = 30, limit = 20, bounds?: RangeBounds): Promise<SearchFilterReport | null> {
    try {
      return asResult<SearchFilterReport | null>(
        await wisefoodRestApi.get<unknown>(
          `${this.basePath}/search-filters?days=${days}&limit=${limit}${rangeQuery(bounds)}`
        ),
        null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getAudience(days = 30, bounds?: RangeBounds): Promise<AudienceReport | null> {
    try {
      return asResult<AudienceReport | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/audience?days=${days}${rangeQuery(bounds)}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getReviewSummary(days = 90, bounds?: RangeBounds): Promise<ReviewSummary | null> {
    try {
      return asResult<ReviewSummary | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/reviews/summary?days=${days}${rangeQuery(bounds)}`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  /**
   * Where one report lives as a spreadsheet, in full: for showing somebody
   * who will fetch it from a script. The console itself downloads with
   * `download(exportPath(…))`, because following this as a link sends no
   * token and the gateway refuses it.
   */
  exportUrl(report: string, days = 30, limit = 1000, bounds?: RangeBounds): string {
    return `${getWisefoodRestApiUrl()}${this.exportPath(report, days, limit, bounds)}`
  }

  /** The same export relative to the API, for `download()`. */
  exportPath(report: string, days = 30, limit = 1000, bounds?: RangeBounds): string {
    const query = new URLSearchParams({
      report, days: String(days), limit: String(limit)
    })
    if (bounds?.since) query.set('since', bounds.since)
    if (bounds?.until) query.set('until', bounds.until)
    return `${this.basePath}/export.csv?${query.toString()}`
  }

  /**
   * How many reports stand against each of these things.
   *
   * For a badge on a curation list, so you can see which recipe to open rather
   * than having to open one to find out. POST because a page of ids does not
   * belong in a query string.
   */
  async getComplaintCounts(
    targetType: string,
    targetIds: string[]
  ): Promise<Record<string, { total: number, open: number }>> {
    if (!targetIds.length) return {}
    try {
      const payload = await wisefoodRestApi.post<unknown>(`${this.basePath}/feedback/counts`, {
        target_type: targetType,
        target_ids: targetIds.slice(0, 200)
      })
      return unwrap<Record<string, { total: number, open: number }>>(payload, 'counts', {})
    } catch {
      lastInsightsFailure.value++
      // A badge is not worth failing the list it sits on.
      return {}
    }
  }

  async getHealth(): Promise<RecorderHealth | null> {
    try {
      return asResult<RecorderHealth | null>(
        await wisefoodRestApi.get<unknown>(`${this.basePath}/health`), null
      )
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  async getSettings(): Promise<{
    settings: Record<string, unknown>, defaults: Record<string, unknown>, platform_enabled: boolean
  } | null> {
    try {
      return asResult(await wisefoodRestApi.get<unknown>(`${this.basePath}/settings`), null)
    } catch {
      lastInsightsFailure.value++
      return null
    }
  }

  /** Change one runtime setting. Returns the error message, or null on success. */
  async setSetting(key: string, value: unknown): Promise<string | null> {
    try {
      await wisefoodRestApi.put(`${this.basePath}/settings/${encodeURIComponent(key)}`, { value })
      return null
    } catch (error) {
      lastInsightsFailure.value++
      const detail = (error as { data?: { error?: { detail?: string } } })?.data?.error?.detail
      return detail || 'Could not save that setting.'
    }
  }

  // ---- Q&A review (proxied to FoodScholar) --------------------------------
  async getQaRequests(params: {
    limit?: number, offset?: number, negativeOnly?: boolean, hasFeedback?: boolean
    search?: string, userId?: string, language?: string
  } = {}): Promise<{ total: number, items: QaRequestRow[] }> {
    try {
      const query = new URLSearchParams({
        limit: String(params.limit ?? 50),
        offset: String(params.offset ?? 0)
      })
      if (params.negativeOnly) query.set('negative_only', 'true')
      if (params.hasFeedback !== undefined) query.set('has_feedback', String(params.hasFeedback))
      if (params.search) query.set('search', params.search)
      if (params.userId) query.set('user_id', params.userId)
      if (params.language) query.set('language', params.language)
      const payload = await wisefoodRestApi.get<unknown>(
        `/foodscholar/qa/requests?${query.toString()}`
      )
      return {
        total: unwrap<number>(payload, 'total', 0),
        items: unwrap<QaRequestRow[]>(payload, 'items', [])
      }
    } catch {
      lastInsightsFailure.value++
      return { total: 0, items: [] }
    }
  }

  async getQaRequest(requestId: string): Promise<QaRequestDetail | null> {
    try {
      return asResult<QaRequestDetail | null>(
        await wisefoodRestApi.get<unknown>(
          `/foodscholar/qa/requests/${encodeURIComponent(requestId)}`
        ),
        null
      )
    } catch (error) {
      // Missing is not broken: a stale link and a dead gateway must not read
      // the same. Only the latter is a failure.
      if (!isNotFound(error)) lastInsightsFailure.value++
      return null
    }
  }

  async getReviews(targetType: string, targetId: string): Promise<ReviewRow[]> {
    try {
      const query = new URLSearchParams({ target_type: targetType, target_id: targetId })
      const payload = await wisefoodRestApi.get<unknown>(
        `${this.basePath}/reviews?${query.toString()}`
      )
      return unwrap<ReviewRow[]>(payload, 'items', [])
    } catch {
      lastInsightsFailure.value++
      return []
    }
  }

  /** Record a verdict. The reviewer comes from the token, never the body. */
  async recordReview(review: {
    target_type: string, target_id: string, verdict: string
    notes?: string, tags?: string[], request_id?: string
  }): Promise<boolean> {
    try {
      await wisefoodRestApi.post(`${this.basePath}/reviews`, review)
      return true
    } catch {
      lastInsightsFailure.value++
      return false
    }
  }
}

export default new InsightsApiService()
