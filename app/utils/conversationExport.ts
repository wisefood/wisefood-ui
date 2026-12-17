import type { ConversationReview, ConversationRow, TranscriptMessage } from '~/services/insightsApi'
import { chatStepLabel } from '~/utils/labels'

/**
 * One FoodChat conversation in a form that leaves the console: as JSON for a
 * notebook, as plain text for reading or pasting into a document.
 *
 * Built from what the page already loaded, in the same shape as a line of the
 * gateway's `conversations.jsonl` export, so a conversation saved here and one
 * taken from the bulk export can go through the same script.
 */

type Transcript = NonNullable<ConversationReview['transcript']>

export interface ConversationRecord {
  conversation_id: string
  started_at: string | null
  truncated: boolean
  messages: Array<Pick<TranscriptMessage, 'id' | 'role' | 'content' | 'truncated' | 'intent' | 'plan_id' | 'timestamp'>>
  plans: Transcript['plans']
  /** How it went, when the list row is at hand: turns, plans, waits, ratings. */
  summary?: Omit<ConversationRow, 'user_id'>
}

export function conversationRecord(transcript: Transcript, row?: ConversationRow | null): ConversationRecord {
  const record: ConversationRecord = {
    conversation_id: transcript.session_id,
    started_at: transcript.created_at,
    truncated: transcript.truncated,
    messages: transcript.messages.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      truncated: m.truncated,
      intent: m.intent,
      plan_id: m.plan_id,
      timestamp: m.timestamp
    })),
    plans: transcript.plans
  }
  if (row) {
    // Who it was stays in the console, as in the bulk export.
    const { user_id: _who, ...summary } = row
    record.summary = summary
  }
  return record
}

export function conversationAsJson(transcript: Transcript, row?: ConversationRow | null): string {
  return JSON.stringify(conversationRecord(transcript, row), null, 2)
}

const speaker = (role: string) => (role === 'user' ? 'Member' : role === 'assistant' ? 'FoodChat' : role)

const clock = (iso: string | null) => {
  if (!iso) return ''
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? '' : at.toISOString().slice(11, 19)
}

/**
 * The conversation as somebody would read it aloud: who spoke, when, and for
 * the member's turns what FoodChat took the message to be.
 */
export function conversationAsText(transcript: Transcript, row?: ConversationRow | null): string {
  const lines: string[] = [`FoodChat conversation ${transcript.session_id}`]
  if (transcript.created_at) lines.push(`Started ${transcript.created_at}`)
  if (row) {
    lines.push(
      `${row.turns} turn${row.turns === 1 ? '' : 's'}, ${row.plans_generated} plan${row.plans_generated === 1 ? '' : 's'} made, ${row.plans_saved} saved`
      + (row.failed_turns ? `, ${row.failed_turns} failed` : '')
    )
  }
  lines.push('')
  for (const message of transcript.messages) {
    const head = [speaker(message.role), clock(message.timestamp)].filter(Boolean).join(' · ')
    const read = message.role === 'user' && message.intent ? ` (read as: ${chatStepLabel(message.intent)})` : ''
    const plan = message.role !== 'user' && message.plan_id ? ` (made plan ${message.plan_id})` : ''
    lines.push(`${head}${read}${plan}`)
    lines.push(message.content + (message.truncated ? ' … (cut short)' : ''))
    lines.push('')
  }
  if (transcript.truncated) lines.push('(The conversation is longer; only its first messages are here.)')
  return lines.join('\n').trimEnd() + '\n'
}

/** A file name that sorts by day and still says which conversation. */
export function conversationFilename(transcript: Transcript, extension: 'json' | 'txt'): string {
  const day = (transcript.created_at ?? '').slice(0, 10) || 'undated'
  return `foodchat-conversation-${day}-${transcript.session_id.slice(0, 8)}.${extension}`
}
