import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { REPORT_ROLES } from '../../roles.js'
import { api } from '../../services/api.js'

const SUGGESTIONS = [
  'How is my business doing this month?',
  'Which items sell best, and which should I restock?',
  'Where is most of my money going?',
  'Is my profit estimate reliable?',
]

export default function AssistantPage() {
  const { business } = useOutletContext()
  const base = `/businesses/${business.id}/ai`
  const { data: status, error } = useData(`${base}/status`)
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState(null)

  const { submit, busy, error: askError, fieldError } = useSubmit(async () => {
    setResult(null)
    setResult(await api(`${base}/ask`, { method: 'POST', body: { question: question.trim() } }))
  })

  if (!REPORT_ROLES.includes(business.role)) return <Alert>The assistant is for owners and managers.</Alert>
  if (error) return <Alert>{error}</Alert>
  if (!status) return <Loading />

  return (
    <>
      <PageHeader title="AI assistant">Ask questions about your own sales, expenses and stock.</PageHeader>
      {!status.enabled ? (
        <Card>
          <p className="font-semibold">The assistant is not switched on.</p>
          <p className="mt-2 text-sm text-slate-600">
            It needs an AI provider key set on the server. Everything else in BiasharaOS works without it, including your{' '}
            <Link to={`/app/${business.id}/reports`} className="underline">reports</Link>.
          </p>
        </Card>
      ) : (
        <div className="max-w-3xl space-y-4">
          <Card>
            <form onSubmit={submit} className="space-y-3" noValidate>
              <Field label="Your question" as="textarea" rows={3} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} error={fieldError('question')} />
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="rounded-full border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100" onClick={() => setQuestion(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <Alert>{askError && !askError.details?.length ? askError.message : null}</Alert>
              <Button type="submit" disabled={busy || question.trim().length < 3}>{busy ? 'Thinking…' : 'Ask'}</Button>
            </form>
          </Card>
          {result && (
            <Card title="Answer">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{result.answer}</p>
              <p className="mt-3 text-xs text-slate-500">
                Based on your figures from {result.period.from} to {result.period.to}. AI can make mistakes: check important numbers on the{' '}
                <Link to={`/app/${business.id}/reports`} className="underline">Reports</Link> page.
              </p>
            </Card>
          )}
          <p className="text-xs text-slate-500">
            Your totals, item names and expense categories for the period are sent to the AI provider to answer. Customer names, phone numbers and staff details are not.
          </p>
        </div>
      )}
    </>
  )
}
