'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import {
  eraseForRequest,
  resolveRequest,
  type QueueState,
} from './actions';

function Submit({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="eyebrow link-quiet text-stone disabled:opacity-50"
    >
      {pending ? busy : label}
    </button>
  );
}

export type RequestRowData = {
  id: number;
  reference: string;
  kind: string;
  email: string;
  phone: string | null;
  name: string | null;
  detail: string | null;
  status: string;
  resolutionNote: string | null;
  handledBy: string | null;
  received: string;
  ageDays: number;
};

const STATUS_LABEL: Record<string, string> = {
  received: 'Received',
  in_progress: 'In progress',
  completed: 'Completed',
  refused: 'Refused',
};

export function RequestRow({
  request,
  canErase,
}: {
  request: RequestRowData;
  canErase: boolean;
}) {
  const [eraseState, eraseAction] = useActionState<QueueState, FormData>(
    eraseForRequest,
    {},
  );
  const [resolveState, resolveAction] = useActionState<QueueState, FormData>(
    resolveRequest,
    {},
  );
  const [confirming, setConfirming] = useState(false);

  const open = request.status === 'received' || request.status === 'in_progress';
  /* The DPDP Rules expect grievances answered inside 90 days. Thirty
   * is the internal line, so there is room to actually do the work. */
  const overdue = open && request.ageDays > 30;

  return (
    <li className="border-b border-line/70 py-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[0.875rem] tracking-wider">
              {request.reference}
            </span>
            <span className="eyebrow border border-line px-2 py-1 text-[0.5625rem] text-stone">
              {request.kind}
            </span>
            <span
              className={`eyebrow px-2 py-1 text-[0.5625rem] ${
                open
                  ? 'bg-sienna-tint text-sienna-dark'
                  : 'border border-line text-stone'
              }`}
            >
              {STATUS_LABEL[request.status] ?? request.status}
            </span>
            {overdue && (
              <span className="eyebrow bg-maroon px-2 py-1 text-[0.5625rem] text-white">
                {request.ageDays} days old
              </span>
            )}
          </p>

          <p className="mt-2 text-[0.9375rem] text-graphite">
            {request.name || 'No name given'} &middot; {request.email}
            {request.phone && ` · ${request.phone}`}
          </p>
          {request.detail && (
            <p className="mt-2 max-w-2xl whitespace-pre-wrap text-[0.875rem] leading-relaxed text-stone">
              {request.detail}
            </p>
          )}
          {request.resolutionNote && (
            <p className="mt-3 max-w-2xl border-l-2 border-line pl-4 text-[0.8125rem] leading-relaxed text-stone">
              {request.resolutionNote}
              {request.handledBy && ` — ${request.handledBy}`}
            </p>
          )}
        </div>

        <p className="shrink-0 text-[0.75rem] text-stone">{request.received}</p>
      </div>

      {open && (
        <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
          <form action={resolveAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={request.id} />
            <div>
              <label
                htmlFor={`note-${request.id}`}
                className="field-label"
              >
                What did you do?
              </label>
              <input
                id={`note-${request.id}`}
                name="note"
                className="field field-boxed w-[22rem] max-w-full"
                placeholder="Sent them a copy of their order history"
              />
            </div>
            <select
              name="status"
              defaultValue="completed"
              aria-label="New status"
              className="field field-boxed w-[10rem]"
            >
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="refused">Refused</option>
            </select>
            <Submit label="Save" busy="Saving…" />
          </form>

          {canErase && request.kind === 'erasure' && (
            <form action={eraseAction}>
              <input type="hidden" name="id" value={request.id} />
              {confirming ? (
                <div className="flex items-center gap-4">
                  <Submit label="Yes, erase" busy="Erasing…" />
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="eyebrow link-quiet text-stone"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="eyebrow link-quiet text-maroon"
                >
                  Erase their data
                </button>
              )}
            </form>
          )}
        </div>
      )}

      {(eraseState.error || resolveState.error) && (
        <p role="alert" className="mt-3 text-[0.8125rem] text-maroon">
          {eraseState.error ?? resolveState.error}
        </p>
      )}
      {(eraseState.done || resolveState.done) && (
        <p role="status" className="mt-3 text-[0.8125rem] text-sienna-dark">
          {eraseState.done ?? resolveState.done}
        </p>
      )}
    </li>
  );
}
