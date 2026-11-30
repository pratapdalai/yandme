'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import {
  createTeamMember,
  removeTeamMember,
  resetTeamPassword,
  type TeamState,
} from './actions';

type Member = {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'staff';
  lastLogin: string | null;
  locked: boolean;
  added: string;
};

function Submit({ label, subtle = false }: { label: string; subtle?: boolean }) {
  const { pending } = useFormStatus();
  if (subtle) {
    return (
      <button type="submit" disabled={pending} className="eyebrow link-quiet text-stone">
        {pending ? '…' : label}
      </button>
    );
  }
  return (
    <button type="submit" disabled={pending} className="btn btn-solid">
      {pending ? 'Working…' : label}
    </button>
  );
}

/** The one-time password, shown once and never again. */
function PasswordNotice({ state }: { state: TeamState }) {
  if (!state.password) return null;
  return (
    <div
      role="status"
      className="mt-4 border border-sienna/40 bg-sienna-tint/50 px-5 py-4"
    >
      <p className="text-[0.8125rem] text-sienna-dark">{state.ok}</p>
      <p className="mt-3 text-[0.75rem] uppercase tracking-[0.18em] text-stone">
        Password for {state.email}
      </p>
      <p className="font-display mt-1 text-[1.5rem] tracking-[0.1em] text-ink">
        {state.password}
      </p>
      <p className="mt-2 text-[0.75rem] leading-relaxed text-graphite">
        Shown once and not recoverable. Send it to them now, and ask them to
        change it. Leaving this page loses it &mdash; you would have to reset
        it again.
      </p>
    </div>
  );
}

export function TeamManager({
  members,
  currentUserId,
}: {
  members: Member[];
  currentUserId: number;
}) {
  const [addState, addAction] = useActionState<TeamState, FormData>(
    createTeamMember,
    {},
  );
  const [resetState, resetAction] = useActionState<TeamState, FormData>(
    resetTeamPassword,
    {},
  );
  const [removeState, removeAction] = useActionState<TeamState, FormData>(
    removeTeamMember,
    {},
  );

  return (
    <>
      <section className="mt-10">
        <h2 className="eyebrow text-stone">Add someone</h2>

        <form action={addAction} className="mt-5 space-y-5 border border-line/70 bg-porcelain p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="field-label">Name</label>
              <input id="name" name="name" required maxLength={120} className="field" />
            </div>
            <div>
              <label htmlFor="email" className="field-label">Email</label>
              <input id="email" name="email" type="email" required className="field" />
            </div>
          </div>

          <div>
            <label htmlFor="role" className="field-label">Role</label>
            <select id="role" name="role" defaultValue="staff" className="field">
              <option value="staff">Staff &mdash; orders, stock, photographs, enquiries</option>
              <option value="owner">Owner &mdash; everything, including prices and the team</option>
            </select>
          </div>

          {addState.error && (
            <p role="alert" className="text-[0.8125rem] text-[#b4432c]">
              {addState.error}
            </p>
          )}

          <Submit label="Create account" />
        </form>

        <PasswordNotice state={addState} />
      </section>

      <section className="mt-12">
        <h2 className="eyebrow text-stone">Everyone with access</h2>

        {(resetState.error || removeState.error) && (
          <p role="alert" className="mt-4 text-[0.8125rem] text-[#b4432c]">
            {resetState.error ?? removeState.error}
          </p>
        )}
        {removeState.ok && !removeState.password && (
          <p role="status" className="mt-4 text-[0.8125rem] text-sienna">
            {removeState.ok}
          </p>
        )}
        <PasswordNotice state={resetState} />

        <ul className="mt-5 divide-y divide-line/60 border-y border-line/60">
          {members.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem]">
                  {member.name}
                  {member.id === currentUserId && (
                    <span className="ml-2 text-[0.75rem] text-stone">(you)</span>
                  )}
                </p>
                <p className="mt-0.5 text-[0.8125rem] text-stone">{member.email}</p>
                <p className="mt-0.5 text-[0.75rem] text-stone">
                  {member.lastLogin
                    ? `Last signed in ${member.lastLogin}`
                    : `Added ${member.added}, never signed in`}
                  {member.locked && ' · locked out after failed attempts'}
                </p>
              </div>

              <span
                className={`eyebrow px-2 py-1 text-[0.5625rem] ${
                  member.role === 'owner'
                    ? 'bg-sienna-tint text-sienna-dark'
                    : 'bg-bone text-graphite'
                }`}
              >
                {member.role}
              </span>

              <form action={resetAction}>
                <input type="hidden" name="id" value={member.id} />
                <Submit label="Reset password" subtle />
              </form>

              {member.id !== currentUserId && (
                <form action={removeAction}>
                  <input type="hidden" name="id" value={member.id} />
                  <button type="submit" className="eyebrow link-quiet text-[#b4432c]">
                    Remove
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
