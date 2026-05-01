/**
 * ============================================================
 * AVERTISSEMENT DE SECURITE
 * ============================================================
 * Ne JAMAIS exposer votre clé API Groq côté client en production.
 * Quiconque consulte le code source de la page peut la voler.
 *
 * Pour un déploiement sécurisé :
 * 1. Créez un petit serveur backend (Node.js/Express, Next.js, etc.)
 * 2. Stockez la clé API dans une variable d'environnement (.env)
 * 3. Votre frontend appelle votre backend, qui relaie vers Groq
 *
 * Exemple .env :
 *   GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
 *
 * Exemple de proxy Express :
 *   app.post('/api/chat', async (req, res) => {
 *     const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
 *       method: 'POST',
 *       headers: {
 *         'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
 *         'Content-Type': 'application/json'
 *       },
 *       body: JSON.stringify(req.body)
 *     });
 *     const data = await response.json();
 *     res.json(data);
 *   });
 * ============================================================
 */

const API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const API_KEY = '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';
const MODEL = 'llama-3.3-70b-versatile';

const chatMessages = document.getElementById('chatMessages');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');

let conversationHistory = [
    {
        role: 'system',
        content: 'Tu es un assistant personnel utile, concis et amical. Tu réponds en français par défaut.'
    }
];

function addMessage(text, isUser) {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message', isUser ? 'user-message' : 'bot-message');

    const contentDiv = document.createElement('div');
    contentDiv.classList.add('message-content');
    contentDiv.innerHTML = formatMessage(text);

    messageDiv.appendChild(contentDiv);
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return contentDiv;
}

function formatMessage(text) {
    text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
    text = text.replace(/\n/g, '<br>');
    return text;
}

function addTypingIndicator() {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message', 'bot-message');
    messageDiv.id = 'typing';

    const contentDiv = document.createElement('div');
    contentDiv.classList.add('message-content');
    contentDiv.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';

    messageDiv.appendChild(contentDiv);
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function removeTypingIndicator() {
    const typing = document.getElementById('typing');
    if (typing) typing.remove();
}

async function sendMessage() {
    const text = userInput.value.trim();
    if (!text) return;

    userInput.value = '';
    userInput.style.height = 'auto';
    addMessage(text, true);

    conversationHistory.push({ role: 'user', content: text });

    sendBtn.disabled = true;
    addTypingIndicator();

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: MODEL,
                messages: conversationHistory,
                temperature: 0.7,
                max_tokens: 1024,
                stream: true
            })
        });

        if (!response.ok) {
            throw new Error(`Erreur API : ${response.status} ${response.statusText}`);
        }

        removeTypingIndicator();

        const botContent = addMessage('', false);
        let fullResponse = '';
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(line => line.trim().startsWith('data: '));

            for (const line of lines) {
                const data = line.replace('data: ', '').trim();
                if (data === '[DONE]') continue;

                try {
                    const parsed = JSON.parse(data);
                    const delta = parsed.choices[0]?.delta?.content;
                    if (delta) {
                        fullResponse += delta;
                        botContent.innerHTML = formatMessage(fullResponse);
                        chatMessages.scrollTop = chatMessages.scrollHeight;
                    }
                } catch {
                    continue;
                }
            }
        }

        if (!fullResponse) {
            botContent.innerHTML = '<em>Aucune réponse générée.</em>';
        }

        conversationHistory.push({ role: 'assistant', content: fullResponse });

    } catch (error) {
        removeTypingIndicator();
        addMessage(`Erreur : ${error.message}. Vérifiez que votre clé API est correcte.`, false);
        console.error('Erreur:', error);
    } finally {
        sendBtn.disabled = false;
        userInput.focus();
    }
}

sendBtn.addEventListener('click', sendMessage);

userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

userInput.addEventListener('input', () => {
    userInput.style.height = 'auto';
    userInput.style.height = Math.min(userInput.scrollHeight, 120) + 'px';
});
