import React, { useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import {
  MessageCircle, Mail, Send, Clock, CheckCircle2,
  AlertCircle, ExternalLink, Headphones, Shield, Users, Zap,
  ChevronUp, ChevronDown
} from 'lucide-react';

const SUPPORT_CONTACTS = {
  whatsapp: [
    { number: '+260950092429', label: 'Support Line 1', displayNumber: '+260 950 092 429' },
    { number: '+260975851741', label: 'Support Line 2', displayNumber: '+260 975 851 741' },
  ],
  email: 'richfestsupport@gmail.com',
};

const FAQ_ITEMS = [
  {
    question: 'How do I read the AI signals?',
    answer: 'Each signal shows a currency pair, direction (BUY/SELL), and strength percentage. Higher strength means higher confidence. Look for signals with 85%+ strength and all 4 filters passed for best results.',
  },
  {
    question: 'What does the market condition alert mean?',
    answer: 'The market condition monitor tracks the win rate of all signals generated today. If the win rate drops to 55% or below, a red alert advises you to stop trading. When it recovers to 60% or above, a green indicator confirms it\'s safe to trade again.',
  },
  {
    question: 'How is my daily report generated?',
    answer: 'Your daily trading report is generated at 23:00 UTC+2 (close of trading). It includes your total wins/losses, currency pairs traded, ROI earned, and cumulative profit/loss for the day.',
  },
  {
    question: 'What is the capital management system?',
    answer: 'The capital management system recommends trade sizes based on your equity. This helps protect your account from overexposure. Always follow the recommended trade size for your equity level.',
  },
  {
    question: 'How do I upgrade my subscription?',
    answer: 'Go to the Subscription page from the sidebar menu. Choose your preferred plan and follow the payment instructions. Once payment is confirmed, your signal limit will be increased immediately.',
  },
  {
    question: 'What are Smart Money and False Signal detections?',
    answer: 'Smart Money detection identifies institutional trading patterns (large volume spikes, stop hunts, accumulation/distribution). False Signal detection warns you when a signal shows characteristics of potential failure (divergence, low volume, overextended conditions).',

  },
];

const CustomerSupportScreen: React.FC = () => {
  const { user } = useAppContext();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [contactForm, setContactForm] = useState({ subject: '', message: '' });
  const [formSubmitted, setFormSubmitted] = useState(false);

  const openWhatsApp = (number: string) => {
    const cleanNumber = number.replace(/[^0-9+]/g, '');
    const message = encodeURIComponent(
      `Hello Katebe AI Support,\n\nI need assistance with my account.\n\nName: ${user?.name || 'N/A'}\nEmail: ${user?.email || 'N/A'}\nPlan: ${user?.subscription_type?.replace('_', ' ') || 'Free Trial'}\n\n`
    );
    window.open(`https://wa.me/${cleanNumber.replace('+', '')}?text=${message}`, '_blank');
  };

  const openEmail = (subject?: string) => {
    const emailSubject = encodeURIComponent(subject || contactForm.subject || 'Support Request - Katebe AI');
    const emailBody = encodeURIComponent(
      `${contactForm.message || ''}\n\n---\nAccount Details:\nName: ${user?.name || 'N/A'}\nEmail: ${user?.email || 'N/A'}\nPlan: ${user?.subscription_type?.replace('_', ' ') || 'Free Trial'}\nReferral Code: ${user?.referral_code || 'N/A'}`
    );
    window.open(`mailto:${SUPPORT_CONTACTS.email}?subject=${emailSubject}&body=${emailBody}`, '_blank');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    openEmail();
    setFormSubmitted(true);
    setTimeout(() => {
      setFormSubmitted(false);
      setContactForm({ subject: '', message: '' });
    }, 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-yellow-500/20 border border-amber-500/20 flex items-center justify-center mx-auto mb-4">
          <Headphones className="w-8 h-8 text-amber-400" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Customer Support</h1>
        <p className="text-sm text-gray-400 max-w-md mx-auto">
          Our support team is here to help you with any questions or issues. Reach out through any of the channels below.
        </p>
      </div>

      {/* Quick Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* WhatsApp Line 1 */}
        <button
          onClick={() => openWhatsApp(SUPPORT_CONTACTS.whatsapp[0].number)}
          className="group bg-[#111827] border border-white/5 rounded-2xl p-5 hover:border-green-500/30 hover:bg-green-500/5 transition-all text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <MessageCircle className="w-5 h-5 text-green-400" />
          </div>
          <h3 className="text-sm font-semibold text-white mb-1">WhatsApp Line 1</h3>
          <p className="text-xs text-gray-400 mb-2">{SUPPORT_CONTACTS.whatsapp[0].displayNumber}</p>
          <div className="flex items-center gap-1.5 text-green-400 text-xs font-medium">
            <ExternalLink className="w-3 h-3" />
            Open WhatsApp
          </div>
        </button>

        {/* WhatsApp Line 2 */}
        <button
          onClick={() => openWhatsApp(SUPPORT_CONTACTS.whatsapp[1].number)}
          className="group bg-[#111827] border border-white/5 rounded-2xl p-5 hover:border-green-500/30 hover:bg-green-500/5 transition-all text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <MessageCircle className="w-5 h-5 text-green-400" />
          </div>
          <h3 className="text-sm font-semibold text-white mb-1">WhatsApp Line 2</h3>
          <p className="text-xs text-gray-400 mb-2">{SUPPORT_CONTACTS.whatsapp[1].displayNumber}</p>
          <div className="flex items-center gap-1.5 text-green-400 text-xs font-medium">
            <ExternalLink className="w-3 h-3" />
            Open WhatsApp
          </div>
        </button>

        {/* Email */}
        <button
          onClick={() => openEmail('General Inquiry - Katebe AI')}
          className="group bg-[#111827] border border-white/5 rounded-2xl p-5 hover:border-blue-500/30 hover:bg-blue-500/5 transition-all text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <Mail className="w-5 h-5 text-blue-400" />
          </div>
          <h3 className="text-sm font-semibold text-white mb-1">Email Support</h3>
          <p className="text-xs text-gray-400 mb-2 break-all">{SUPPORT_CONTACTS.email}</p>
          <div className="flex items-center gap-1.5 text-blue-400 text-xs font-medium">
            <ExternalLink className="w-3 h-3" />
            Send Email
          </div>
        </button>
      </div>

      {/* Support Hours */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <Clock className="w-5 h-5 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Support Hours</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between p-3 bg-white/[0.02] rounded-xl">
            <span className="text-xs text-gray-400">Monday - Friday</span>
            <span className="text-xs text-white font-mono font-medium">08:00 - 22:00 (UTC+2)</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-white/[0.02] rounded-xl">
            <span className="text-xs text-gray-400">Saturday - Sunday</span>
            <span className="text-xs text-white font-mono font-medium">10:00 - 18:00 (UTC+2)</span>
          </div>
        </div>
        <p className="text-[11px] text-gray-500 mt-3">
          Response times: WhatsApp — usually within 30 minutes during support hours. Email — within 24 hours.
        </p>
      </div>

      {/* Contact Form */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <Send className="w-5 h-5 text-purple-400" />
          <h2 className="text-sm font-semibold text-white">Send a Message</h2>
        </div>

        {formSubmitted ? (
          <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <div>
              <p className="text-sm font-medium text-emerald-400">Email client opened!</p>
              <p className="text-xs text-gray-400 mt-0.5">Complete sending the email in your email client.</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFormSubmit} className="space-y-3">
            <div>
              <label className="text-xs text-gray-500 mb-1.5 block">Subject</label>
              <input
                type="text"
                value={contactForm.subject}
                onChange={e => setContactForm(prev => ({ ...prev, subject: e.target.value }))}
                placeholder="What do you need help with?"
                className="w-full px-3 py-2.5 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50 placeholder:text-gray-600"
                required
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1.5 block">Message</label>
              <textarea
                value={contactForm.message}
                onChange={e => setContactForm(prev => ({ ...prev, message: e.target.value }))}
                placeholder="Describe your issue or question in detail..."
                rows={4}
                className="w-full px-3 py-2.5 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/50 placeholder:text-gray-600 resize-none"
                required
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold text-sm rounded-xl hover:shadow-lg hover:shadow-amber-500/25 transition-all"
              >
                Open Email Client
              </button>
              <span className="text-[10px] text-gray-500">
                This will open your default email app with the message pre-filled.
              </span>
            </div>
          </form>
        )}
      </div>

      {/* FAQ Section */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <AlertCircle className="w-5 h-5 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Frequently Asked Questions</h2>
        </div>

        <div className="space-y-2">
          {FAQ_ITEMS.map((faq, index) => (
            <div key={index} className="border border-white/5 rounded-xl overflow-hidden">
              <button
                onClick={() => setExpandedFaq(expandedFaq === index ? null : index)}
                className="w-full flex items-center justify-between p-3.5 text-left hover:bg-white/[0.02] transition-colors"
              >
                <span className="text-sm text-gray-300 font-medium pr-4">{faq.question}</span>
                {expandedFaq === index ? (
                  <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
                )}
              </button>
              {expandedFaq === index && (
                <div className="px-3.5 pb-3.5 border-t border-white/5">
                  <p className="text-xs text-gray-400 leading-relaxed pt-3">{faq.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex items-center gap-3 p-4 bg-[#111827] border border-white/5 rounded-2xl">
          <Shield className="w-8 h-8 text-amber-400/60" />
          <div>
            <h4 className="text-xs font-semibold text-white">Account Security</h4>
            <p className="text-[10px] text-gray-500 mt-0.5">Your data is encrypted and secure</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4 bg-[#111827] border border-white/5 rounded-2xl">
          <Users className="w-8 h-8 text-purple-400/60" />
          <div>
            <h4 className="text-xs font-semibold text-white">Community</h4>
            <p className="text-[10px] text-gray-500 mt-0.5">Join our WhatsApp trading group</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4 bg-[#111827] border border-white/5 rounded-2xl">
          <Zap className="w-8 h-8 text-cyan-400/60" />
          <div>
            <h4 className="text-xs font-semibold text-white">System Status</h4>
            <p className="text-[10px] text-gray-500 mt-0.5">All systems operational</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerSupportScreen;
