import React, { useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { Gift, Copy, Check, Share2, Users, Award, Zap, MessageCircle, Mail, Send } from 'lucide-react';

const ReferralScreen: React.FC = () => {
  const { user } = useAppContext();
  const [copied, setCopied] = useState(false);

  const referralCode = user?.referral_code || 'KATEBE-0000';
  const referralLink = `app.katebeai.com/ref/${referralCode.replace('-', '')}`;
  const totalReferrals = user?.total_referrals || 0;

  const copyCode = () => {
    navigator.clipboard.writeText(referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareVia = (platform: string) => {
    const message = `Join me on Katebe AI Pocket App - AI Powered OTC Trading Signals! Use my referral code: ${referralCode}\n\n${referralLink}`;
    const encodedMessage = encodeURIComponent(message);
    
    const urls: Record<string, string> = {
      whatsapp: `https://wa.me/?text=${encodedMessage}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodedMessage}`,
      email: `mailto:?subject=Join Katebe AI&body=${encodedMessage}`,
      sms: `sms:?body=${encodedMessage}`,
    };

    window.open(urls[platform], '_blank');
  };

  const rewards = [
    { referrals: 1, reward: '+5 bonus signals/day for 7 days', achieved: totalReferrals >= 1, icon: Zap },
    { referrals: 5, reward: '+20 bonus signals for 1 month', achieved: totalReferrals >= 5, icon: Award },
    { referrals: 10, reward: 'Free 1-month subscription', achieved: totalReferrals >= 10, icon: Gift },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Referral Program</h1>
        <p className="text-xs text-gray-500 mt-0.5">Invite friends and earn rewards</p>
      </div>

      {/* Referral Code Card */}
      <div className="bg-gradient-to-br from-purple-500/10 to-amber-500/10 border border-purple-500/20 rounded-2xl p-6">
        <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Your Referral Code</div>
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 px-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl font-mono text-xl font-bold text-amber-400 tracking-wider">
            {referralCode}
          </div>
          <button onClick={copyCode} className="p-3 bg-amber-500/20 border border-amber-500/30 rounded-xl hover:bg-amber-500/30 transition-colors">
            {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5 text-amber-400" />}
          </button>
        </div>

        <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Referral Link</div>
        <div className="flex items-center gap-3">
          <div className="flex-1 px-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-sm text-gray-300 font-mono truncate">
            {referralLink}
          </div>
          <button onClick={copyLink} className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors">
            <Copy className="w-5 h-5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
          <Users className="w-5 h-5 text-blue-400 mx-auto mb-2" />
          <div className="text-2xl font-bold text-white font-mono">{totalReferrals}</div>
          <div className="text-xs text-gray-500">Friends Invited</div>
        </div>
        <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
          <Zap className="w-5 h-5 text-amber-400 mx-auto mb-2" />
          <div className="text-2xl font-bold text-white font-mono">{user?.bonus_signals || 0}</div>
          <div className="text-xs text-gray-500">Bonus Signals</div>
        </div>
        <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
          <Award className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
          <div className="text-2xl font-bold text-white font-mono">{rewards.filter(r => r.achieved).length}</div>
          <div className="text-xs text-gray-500">Rewards Earned</div>
        </div>
      </div>

      {/* Share Buttons */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Share2 className="w-4 h-4 text-amber-400" />
          Share Referral Link
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button onClick={() => shareVia('whatsapp')} className="flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600/20 border border-emerald-600/30 rounded-xl text-emerald-400 text-sm font-medium hover:bg-emerald-600/30 transition-colors">
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </button>
          <button onClick={() => shareVia('telegram')} className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-500/20 border border-blue-500/30 rounded-xl text-blue-400 text-sm font-medium hover:bg-blue-500/30 transition-colors">
            <Send className="w-4 h-4" />
            Telegram
          </button>
          <button onClick={() => shareVia('sms')} className="flex items-center justify-center gap-2 px-4 py-3 bg-purple-500/20 border border-purple-500/30 rounded-xl text-purple-400 text-sm font-medium hover:bg-purple-500/30 transition-colors">
            <MessageCircle className="w-4 h-4" />
            SMS
          </button>
          <button onClick={() => shareVia('email')} className="flex items-center justify-center gap-2 px-4 py-3 bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-400 text-sm font-medium hover:bg-amber-500/30 transition-colors">
            <Mail className="w-4 h-4" />
            Email
          </button>
        </div>
      </div>

      {/* Reward Tiers */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-white mb-4">Reward Tiers</h3>
        <div className="space-y-4">
          {rewards.map((reward, i) => (
            <div key={i} className={`flex items-center gap-4 p-4 rounded-xl border ${
              reward.achieved ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-white/[0.02] border-white/5'
            }`}>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                reward.achieved ? 'bg-emerald-500/20' : 'bg-white/5'
              }`}>
                <reward.icon className={`w-6 h-6 ${reward.achieved ? 'text-emerald-400' : 'text-gray-600'}`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">Refer {reward.referrals} {reward.referrals === 1 ? 'Friend' : 'Friends'}</span>
                  {reward.achieved && <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-bold rounded-full">EARNED</span>}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">{reward.reward}</p>
              </div>
              {/* Progress */}
              <div className="text-right">
                <div className="text-sm font-bold font-mono text-white">{Math.min(totalReferrals, reward.referrals)}/{reward.referrals}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ReferralScreen;
