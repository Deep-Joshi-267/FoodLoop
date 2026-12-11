import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useAuth } from '../context/AuthContext';
import './AiAgent.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const ONE_HOUR_MS = 60 * 60 * 1000;

const getStorageKey = (userId) => `foodloop_ai_chat_${userId || 'guest'}`;

const loadStoredChat = (userId) => {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.messages) || !parsed.lastMessageAt) {
      return [];
    }
    if (Date.now() - parsed.lastMessageAt > ONE_HOUR_MS) {
      localStorage.removeItem(getStorageKey(userId));
      return [];
    }
    return parsed.messages;
  } catch {
    return [];
  }
};

export function AiAgent() {
  const { user, session } = useAuth();
  const [messages, setMessages] = useState(() => loadStoredChat(user?.id));
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const chatMessagesRef = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    setMessages(loadStoredChat(user?.id));
  }, [user?.id]);

  useEffect(() => {
    if (chatMessagesRef.current && (messages.length > 0 || loading)) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const persistMessages = (nextMessages) => {
    try {
      localStorage.setItem(
        getStorageKey(user?.id),
        JSON.stringify({
          messages: nextMessages,
          lastMessageAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleClearChat = () => {
    localStorage.removeItem(getStorageKey(user?.id));
    setMessages([]);
    setError('');
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setError('');
    const userMsg = { role: 'user', text: trimmed };
    const updatedWithUser = [...messages, userMsg];
    setMessages(updatedWithUser);
    persistMessages(updatedWithUser);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/ai-agent/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          history: messages,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get AI response.');
      }

      const aiMsg = { role: 'model', text: data.reply };
      const updatedWithAi = [...updatedWithUser, aiMsg];
      setMessages(updatedWithAi);
      persistMessages(updatedWithAi);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-agent-page">
      <div className="ai-agent-container">
        <div className="ai-agent-header">
          <div>
            <span className="ai-agent-badge">AI ASSISTANT</span>
            <h1 className="ai-agent-title">FoodLoop AI Agent</h1>
            <p className="ai-agent-subtitle">
              Ask about your restaurant&apos;s sales, items, orders, or how to use FoodLoop.
            </p>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              className="ai-clear-btn"
              onClick={handleClearChat}
              disabled={loading}
            >
              Clear Chat
            </button>
          )}
        </div>

        <div className="ai-chat-card">
          <div className="ai-chat-messages" ref={chatMessagesRef}>
            {messages.length === 0 ? (
              <div className="ai-empty-state">
                <div className="ai-empty-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z" />
                  </svg>
                </div>
                <p className="ai-empty-text">
                  Ask me about your sales, items, or how to use FoodLoop
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`ai-message-row ${msg.role === 'user' ? 'user' : 'model'}`}
                >
                  <div className={`ai-message-bubble ${msg.role === 'user' ? 'user' : 'model'}`}>
                    {msg.role === 'model' ? (
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    ) : (
                      msg.text
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="ai-message-row model">
                <div className="ai-message-bubble model ai-typing">
                  <span className="ai-dot" />
                  <span className="ai-dot" />
                  <span className="ai-dot" />
                </div>
              </div>
            )}

          </div>

          {error && <div className="ai-error-banner">{error}</div>}

          <form className="ai-chat-input-bar" onSubmit={handleSend}>
            <input
              type="text"
              className="ai-chat-input"
              placeholder="Ask about your orders, revenue, or FoodLoop..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="ai-send-btn"
              disabled={loading || !input.trim()}
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
