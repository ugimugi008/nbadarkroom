import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Link } from 'lucide-react';
import { inviteLinkFor } from '../services/roomService';

interface WaitingRoomScreenProps {
  roomCode: string;
  hostName: string;
  onCancel: () => Promise<void>;
}

export const WaitingRoomScreen: React.FC<WaitingRoomScreenProps> = ({
  roomCode,
  hostName,
  onCancel,
}) => {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const handleCopy = async (what: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'code' ? roomCode : inviteLinkFor(roomCode));
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="min-h-screen darkroom-grid-bg flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#141820] border border-white/10 rounded-xl p-8 space-y-6 text-center shadow-2xl">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            Waiting For Opponent
          </p>
          <h2 className="font-display text-3xl font-bold text-white">
            Share Room Code
          </h2>
          <p className="text-sm text-slate-400">
            Hosted by <span className="text-slate-200 font-medium">{hostName}</span> · Draft begins automatically when your friend joins.
          </p>
        </div>

        <div className="py-5 px-4 rounded-xl bg-[#11141A] border border-dashed border-amber-500/50 space-y-3">
          <div className="font-mono-tabular text-4xl font-bold tracking-[0.3em] text-amber-400 select-all">
            {roomCode}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('code')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#222936] hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              {copied === 'code' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied === 'code' ? 'Copied Code' : 'Copy Room Code'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('link')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#222936] hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              {copied === 'link' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link className="w-3.5 h-3.5" />
              )}
              {copied === 'link' ? 'Copied Link' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Cancel Room
        </button>
      </div>
    </div>
  );
};
