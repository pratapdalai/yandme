'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import {
  cancelOrder,
  updateOrderStatus,
  type OrderActionState,
} from '../actions';

function Submit({ label, danger = false }: { label: string; danger?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`btn w-full ${danger ? 'btn-outline' : 'btn-solid'}`}
    >
      {pending ? 'Saving…' : label}
    </button>
  );
}

export function OrderControls({
  orderNumber,
  financialStatus,
  fulfillmentStatus,
  cancelled,
  mayCancel,
}: {
  orderNumber: string;
  financialStatus: string;
  fulfillmentStatus: string;
  cancelled: boolean;
  mayCancel: boolean;
}) {
  const [state, action] = useActionState<OrderActionState, FormData>(
    updateOrderStatus,
    {},
  );
  const [cancelState, cancelAction] = useActionState<OrderActionState, FormData>(
    cancelOrder,
    {},
  );
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="border-t border-line/60 pt-6">
      <h2 className="eyebrow text-stone">Update</h2>

      <form action={action} className="mt-4 space-y-5">
        <input type="hidden" name="orderNumber" value={orderNumber} />

        <div>
          <label htmlFor="financialStatus" className="field-label">Payment</label>
          <select
            id="financialStatus"
            name="financialStatus"
            defaultValue={financialStatus}
            className="field"
          >
            <option value="pending">Awaiting payment</option>
            <option value="paid">Paid</option>
            <option value="partially_paid">Part paid</option>
            <option value="refunded">Refunded</option>
            <option value="partially_refunded">Part refunded</option>
            <option value="voided">Voided</option>
          </select>
        </div>

        <div>
          <label htmlFor="fulfillmentStatus" className="field-label">Delivery</label>
          <select
            id="fulfillmentStatus"
            name="fulfillmentStatus"
            defaultValue={fulfillmentStatus}
            className="field"
          >
            <option value="unfulfilled">Not dispatched</option>
            <option value="partial">Partly dispatched</option>
            <option value="fulfilled">Dispatched</option>
            <option value="on_hold">On hold</option>
          </select>
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-stone">
            Marking it dispatched deducts the reserved stock, because the
            pieces have left the studio.
          </p>
        </div>

        <div>
          <label htmlFor="note" className="field-label">Add a note</label>
          <textarea
            id="note"
            name="note"
            rows={2}
            className="field resize-y"
            placeholder="Optional, saved to the history"
          />
        </div>

        {state.error && (
          <p role="alert" className="text-[0.8125rem] text-[#b4432c]">
            {state.error}
          </p>
        )}
        {state.ok && (
          <p role="status" className="text-[0.8125rem] text-sienna">
            Saved.
          </p>
        )}

        <Submit label="Save changes" />
      </form>

      {!cancelled && mayCancel && (
        <div className="mt-8 border-t border-line/60 pt-6">
          {!confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="eyebrow link-quiet text-stone"
            >
              Cancel this order
            </button>
          ) : (
            <form action={cancelAction} className="space-y-4">
              <input type="hidden" name="orderNumber" value={orderNumber} />
              <p className="text-[0.8125rem] leading-relaxed text-graphite">
                This releases the reserved stock back to the shop. It cannot be
                undone.
              </p>
              <div>
                <label htmlFor="reason" className="field-label">Reason</label>
                <input
                  id="reason"
                  name="reason"
                  className="field"
                  placeholder="Customer changed their mind"
                />
              </div>
              {cancelState.error && (
                <p role="alert" className="text-[0.8125rem] text-[#b4432c]">
                  {cancelState.error}
                </p>
              )}
              <Submit label="Cancel the order" danger />
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="eyebrow link-quiet w-full text-stone"
              >
                Keep it
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
