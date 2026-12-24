import wisefoodRestApi from './wisefoodRestApi'
import { requestTimeoutError, SLOW_REQUEST_TIMEOUT_MS } from '~/utils/requestTimeout'

export type QaRetriever = 'rag' | 'linearrag'

export interface QaClarificationResponse {
  question_id: string
  selected_values: string[]
  free_text?: string | null
}

export interface QaAskRequest {
  question: string
  mode?: string
  model?: string
  rag_enabled?: boolean
  retriever?: QaRetriever
  top_k?: number
  expertise_level?: string
  language?: string
  user_id?: string
  member_id?: string
  experience_group?: string
  qa_thread_id?: string
  clarification_response?: QaClarificationResponse | null
  /** "claim_check": judge the question as a claim; the result carries claim_verdict. */
  intent?: 'answer' | 'claim_check'
}

export interface QaCitation {
  /**
   * The UI's names for a citation's identity.
   *
   * FoodScholar sends `source_id` / `source_title`; twenty-five read sites
   * across six files expect `article_urn` / `article_title`. Rather than
   * rename all of them, citations are normalised once on the way in — see
   * `normalizeQaCitations`.
   */
  article_urn: string
  article_title: string
  /** As sent by FoodScholar; kept so nothing downstream loses the original. */
  source_id?: string
  source_title?: string
  source_url?: string
  source_type?: 'article' | 'guide' | 'guideline' | null
  authors?: string[] | null
  year?: number | null
  journal?: string | null
  section?: string | null
  quote?: string | null
  /** Source text around the quote, so previews show the line in context. */
  quote_context_before?: string | null
  quote_context_after?: string | null
  confidence?: string | null
  relevance_score?: number | null
  /**
   * Guide-routing hints on guideline citations (same contract as tip
   * evidence): they let the UI land on the guide page — rule highlighted,
   * PDF page open — even when the rule itself is not publicly readable.
   */
  guide_urn?: string | null
  region?: string | null
  page_no?: number | null
}

export interface QaAnswer {
  answer: string
  citations: QaCitation[]
  confidence?: string | null
  model_used?: string | null
  rag_used?: boolean
  articles_consulted?: number | null
}

export interface QaDualAnswerFeedback {
  request_id: string
  answer_a_label?: string | null
  answer_b_label?: string | null
}

export interface QaRetrievedArticle {
  source_type?: 'article' | 'guide' | 'guideline' | null
  urn: string
  title: string
  authors?: string[] | null
  venue?: string | null
  publication_year?: string | null
  category?: string | null
  tags?: string[]
  similarity_score?: number | null
  /** Guide-routing hints for guideline sources (venue carries the region). */
  guide_urn?: string | null
  page_no?: number | null
  /** Prioritization signals surfaced for transparency (articles only). */
  citation_count?: number | null
  influential_citation_count?: number | null
  study_type?: string | null
  /**
   * Whether the full text is free to read, and the identifier that resolves
   * to the paper. The stored `url` always points at Semantic Scholar rather
   * than the publisher, so the DOI is the only link to the article itself.
   */
  open_access?: boolean | null
  doi?: string | null
  /** Plain-language study design, e.g. "animal study", for labelling. */
  evidence_label?: string | null
  is_human_evidence?: boolean | null
}

export interface QaClarificationOption {
  label: string
  value: string
}

export interface QaClarification {
  id: string
  question: string
  input_type: 'single_choice' | 'multiple_choice' | 'free_text' | 'number' | 'boolean'
  options?: QaClarificationOption[]
  allow_free_text?: boolean
  reason?: string | null
}

/**
 * One user-visible step of FoodScholar's agentic pipeline, for the inline
 * collapsible reasoning disclosure. Streamed twice per step over SSE (status
 * running → done, same id) and included in full on the final result.
 */
export interface QaReasoningStep {
  id: string
  kind: 'plan' | 'search' | 'rank' | 'notes' | 'evaluate' | 'repair' | 'answer' | 'cache' | 'clarification'
  status: 'running' | 'done'
  title: string
  detail?: string | null
  round?: number
  elapsed_ms?: number | null
  data?: Record<string, unknown>
}

/** A parsed SSE frame from the streaming QA endpoint. */
export interface QaStreamEvent {
  event: string
  data: Record<string, unknown>
}

/** A research note the pipeline carries on the conversation thread. */
export interface QaResearchNote {
  text: string
  kind: 'finding' | 'gap' | 'lead'
  sub_question_id?: string | null
  source_urns?: string[]
}

/** What the thread remembers into the next turn, made visible to the user. */
export interface QaConversationContext {
  summary?: string | null
  notes?: QaResearchNote[]
  turn_count?: number
}

export interface QaAskResult {
  question: string
  mode: string
  needs_clarification: boolean
  qa_thread_id?: string | null
  clarification?: QaClarification | null
  primary_answer: QaAnswer
  secondary_answer?: QaAnswer | null
  dual_answer_feedback?: QaDualAnswerFeedback | null
  retrieved_sources?: QaRetrievedArticle[]
  /** @deprecated use retrieved_sources */
  retrieved_articles?: QaRetrievedArticle[]
  follow_up_suggestions?: string[]
  generated_at?: string
  cache_hit?: boolean
  request_id?: string
  memory_suggestions?: QaMemorySuggestion[] | null
  /** Pipeline steps that produced this answer; null on the legacy pipeline. */
  reasoning_steps?: QaReasoningStep[] | null
  /** What the thread carries into the next turn (summary + research notes). */
  conversation_context?: QaConversationContext | null
  /**
   * A claim check's verdict, once FoodScholar returns one itself. Until then
   * the UI reads it from the answer's first line (utils/claimCheck).
   */
  claim_verdict?: { verdict?: string | null } | string | null
  /** Set by the UI: this exchange checked a claim, and what it found. */
  ui_claim?: { verdict: 'supported' | 'partly' | 'not_supported' | 'unclear' | null } | null
}

/** Consent nudge for a durable preference expressed in the question —
 *  same shape as FoodChat's MemorySuggestion so the UI treats both alike. */
export interface QaMemorySuggestion {
  id: string
  kind: 'like' | 'dislike' | 'cuisine' | 'allergy_hint' | 'goal' | 'dietary_pattern'
  value: string
  statement: string
  /** The question it was inferred from; echoed back on accept as provenance. */
  source_text?: string | null
  /** The profile already holds this value: shown pre-selected, nothing to answer. */
  already_known?: boolean
  /** What the profile holds that accepting would replace (e.g. "omnivore"). */
  contradicts?: string[] | null
}

export interface QaQuestionsResult {
  questions: string[]
  generated_at?: string
  cache_hit?: boolean
}

export interface QaTipsResult {
  did_you_know: string[]
  tips: string[]
  did_you_know_detail?: Array<{
    text: string
    evidence?: {
      urn: string
      passage?: string
      title?: string
      publication_year?: string
      /**
       * Link hints. Present for guideline-sourced tips so the citation still
       * resolves when the rule itself is no longer publicly readable.
       */
      source_type?: string | null
      guide_urn?: string | null
      page_no?: number | null
      region?: string | null
      /** Age window (months) when the rule is written for an age group. */
      age_min_months?: number | null
      age_max_months?: number | null
    }
  }>
  tips_detail?: Array<{
    text: string
    evidence?: {
      urn: string
      passage?: string
      title?: string
      publication_year?: string
      /**
       * Link hints. Present for guideline-sourced tips so the citation still
       * resolves when the rule itself is no longer publicly readable.
       */
      source_type?: string | null
      guide_urn?: string | null
      page_no?: number | null
      region?: string | null
      /** Age window (months) when the rule is written for an age group. */
      age_min_months?: number | null
      age_max_months?: number | null
    }
  }>
  generated_at?: string
  cache_hit?: boolean
}

export interface QaFeedbackRequest {
  request_id: string
  preferred_answer: 'a' | 'b'
  helpfulness?: string
  target_answer?: string
  reason?: string
}

/**
 * Parse one SSE frame ("event: name\ndata: {...}") into a QaStreamEvent.
 * Comment frames (keep-alives, ": keep-alive") and unparseable data yield null.
 */
/**
 * Give every citation the identity fields the UI reads.
 *
 * FoodScholar's Citation model is `source_id` / `source_title`; this client's
 * type and every consumer of it use `article_urn` / `article_title`. The
 * mismatch is invisible for hovering — `quote`, `section` and the context
 * fields have matching names, which is why the passage preview always worked —
 * and fatal for opening one, because `article_urn` was `undefined` and the
 * router was handed `/foodscholar/undefined`. Evaluators reported exactly
 * that: the hover is useful, the click goes nowhere.
 *
 * Normalising here rather than renaming the consumers keeps one contract in
 * one place, and leaves the original fields on the object.
 */
export function normalizeQaCitations<T>(payload: T): T {
  const cites = (payload as { citations?: unknown })?.citations
  if (!Array.isArray(cites)) return payload
  for (const c of cites) {
    if (!c || typeof c !== 'object') continue
    const cite = c as Record<string, unknown>
    if (!cite.article_urn && typeof cite.source_id === 'string') {
      cite.article_urn = cite.source_id
    }
    if (!cite.article_title && typeof cite.source_title === 'string') {
      cite.article_title = cite.source_title
    }
  }
  return payload
}

function parseSseFrame(frame: string): QaStreamEvent | null {
  let eventName = ''
  const dataLines: string[] = []
  for (const line of frame.split('\n')) {
    if (line.startsWith(':')) continue
    if (line.startsWith('event:')) eventName = line.slice(6).trim()
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }
  if (!eventName || !dataLines.length) return null
  try {
    // Citations arrive on their own event and inside the terminal `done`
    // payload, so both go through the same normalisation.
    return { event: eventName, data: normalizeQaCitations(JSON.parse(dataLines.join('\n'))) }
  } catch {
    return null
  }
}

class FoodScholarApiService {
  private readonly basePath = '/foodscholar/qa'

  async askQuestion(payload: QaAskRequest): Promise<QaAskResult> {
    // The whole agentic answer in one response: as slow as the model is.
    const result = await wisefoodRestApi.post<QaAskResult, QaAskRequest>(`${this.basePath}/ask`, payload, {
      timeoutMs: SLOW_REQUEST_TIMEOUT_MS
    })
    return normalizeQaCitations(result)
  }

  /**
   * Streaming ask: yields the agentic pipeline's SSE events as they arrive —
   * `step` (reasoning steps), `stage.*` (detail), `answer_delta` (answer
   * tokens), `citations`, and a terminal `done` / `clarification` / `error`.
   *
   * Ends, and closes the connection, when `options.signal` aborts (a new
   * question, the page going away), when nothing arrives for
   * `options.idleTimeoutMs` (a stalled pipeline: 408 TIMEOUT), and when the
   * caller stops reading early. It used to run until the server hung up.
   */
  async* askQuestionStream(
    payload: QaAskRequest,
    options: { signal?: AbortSignal, idleTimeoutMs?: number } = {}
  ): AsyncGenerator<QaStreamEvent> {
    const idleTimeoutMs = options.idleTimeoutMs ?? 60_000
    const controller = new AbortController()
    const onCallerAbort = () => controller.abort(options.signal?.reason)
    if (options.signal?.aborted) controller.abort(options.signal.reason)
    else options.signal?.addEventListener('abort', onCallerAbort, { once: true })

    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let idleFired = false
    const armIdle = () => {
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        idleFired = true
        controller.abort()
      }, idleTimeoutMs)
    }

    let finished = false
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
    try {
      armIdle()
      const response = await wisefoodRestApi.postStream(`${this.basePath}/ask/stream`, payload, {
        signal: controller.signal
      })
      reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        armIdle()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let frameEnd = buffer.indexOf('\n\n')
        while (frameEnd >= 0) {
          const frame = buffer.slice(0, frameEnd)
          buffer = buffer.slice(frameEnd + 2)
          const parsed = parseSseFrame(frame)
          if (parsed) yield parsed
          frameEnd = buffer.indexOf('\n\n')
        }
      }
      const tail = parseSseFrame(buffer)
      finished = true
      if (tail) yield tail
    } catch (error) {
      if (idleFired) throw requestTimeoutError(idleTimeoutMs)
      throw error
    } finally {
      if (idleTimer) clearTimeout(idleTimer)
      options.signal?.removeEventListener('abort', onCallerAbort)
      // Stopped early (an answer's `done`, an error, a cancel): hang up.
      if (!finished) controller.abort()
      reader?.releaseLock()
    }
  }

  async submitFeedback(payload: QaFeedbackRequest): Promise<string | Record<string, unknown>> {
    return wisefoodRestApi.post<string | Record<string, unknown>, QaFeedbackRequest>(`${this.basePath}/feedback`, payload)
  }

  async listModels(): Promise<string[] | Record<string, unknown>> {
    return wisefoodRestApi.get<string[] | Record<string, unknown>>(`${this.basePath}/models`)
  }

  async listQuestions(language?: string | null): Promise<QaQuestionsResult> {
    // language returns starter questions localized to the user's app locale.
    return wisefoodRestApi.get<QaQuestionsResult>(`${this.basePath}/questions`, {
      params: language ? { language } : undefined
    })
  }

  async submitMemoryDecision(
    memberId: string,
    suggestion: QaMemorySuggestion,
    decision: 'accept' | 'decline'
  ): Promise<{ applied: boolean, decision: string }> {
    return wisefoodRestApi.post(`${this.basePath}/memory`, {
      member_id: memberId,
      suggestion,
      decision
    })
  }

  async listTips(memberId?: string | null, language?: string | null): Promise<QaTipsResult> {
    // member_id personalizes tips to the member's accumulated profile;
    // without it FoodScholar serves the shared generic daily tips.
    //
    // language decides what the tip is WRITTEN in. The caption above it is
    // translated by vue-i18n, so without this the dashboard showed a Hungarian
    // heading over an English sentence. It is also part of FoodScholar's cache
    // key, so it has to be sent rather than left to a default.
    const params: Record<string, string> = {}
    if (memberId) params.member_id = memberId
    if (language) params.language = language
    return wisefoodRestApi.get<QaTipsResult>(`${this.basePath}/tips`, {
      params: Object.keys(params).length ? params : undefined
    })
  }
}

export default new FoodScholarApiService()
