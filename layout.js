(() => { const find = (title) => [...document.querySelectorAll('.card')].find((card) => card.querySelector('h2')?.textContent.trim() === title); const chat = find('AI 對話'); const events = find('睡眠聲音事件'); if (chat && events) { chat.id = 'aiChatCard'; document.querySelector('main')?.insertBefore(chat, events); } })();

