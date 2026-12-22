/* Adds a "Tyler RAG" tab to the site assistant. It asks the hosted app at
   tyler-rag-career.vercel.app, which enforces its own limits. */
(function () {
    'use strict';
    var API = 'https://tyler-rag-career.vercel.app';
    var panel = document.getElementById('sa-panel');
    var header = document.getElementById('sa-header');
    if (!panel || !header) return;

    var style = document.createElement('style');
    style.textContent = [
        '#sa-tabs{display:flex;border-bottom:1px solid var(--border-subtle,#2a2f2c)}',
        '#sa-tabs button{flex:1;background:none;border:0;border-bottom:2px solid transparent;padding:8px;font-size:.72rem;cursor:pointer;color:var(--text-muted,#8a938d)}',
        '#sa-tabs button[aria-selected="true"]{color:var(--accent,#00ff87);border-bottom-color:var(--accent,#00ff87)}',
        '#sa-panel.rag>#sa-info-bar,#sa-panel.rag>#sa-messages,#sa-panel.rag>#sa-suggestions,#sa-panel.rag>#sa-input-row{display:none!important}',
        '#sa-rag{display:none;flex-direction:column;gap:8px;padding:12px 14px;font-size:.76rem;line-height:1.55;color:var(--text-secondary,#c3cbc6)}',
        '#sa-panel.rag>#sa-rag{display:flex}',
        '#sa-rag p{margin:0}',
        '#sa-rag a{color:var(--accent,#00ff87)}',
        '#sa-rag-answer{max-height:220px;overflow-y:auto;white-space:pre-wrap}',
        '#sa-rag form{display:flex;gap:6px}',
        '#sa-rag input{flex:1;min-width:0;background:rgba(160,176,162,.055);border:1px solid var(--border-subtle,#2a2f2c);border-radius:8px;color:var(--text-primary,#eef2ef);padding:7px 10px;font-size:.75rem}',
        '#sa-rag button{background:rgba(160,176,162,.055);border:1px solid var(--border-subtle,#2a2f2c);border-radius:8px;color:var(--text-primary,#eef2ef);padding:6px 10px;cursor:pointer;font-size:.72rem}',
        '#sa-rag button:disabled{opacity:.5;cursor:not-allowed}',
        '#sa-rag button[aria-pressed="true"]{border-color:var(--accent,#00ff87)}',
        '#sa-rag small{color:var(--text-muted,#8a938d)}'
    ].join('');
    document.head.appendChild(style);

    var tabs = document.createElement('div');
    tabs.id = 'sa-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.innerHTML =
        '<button type="button" role="tab" aria-selected="true">Quick answers</button>' +
        '<button type="button" role="tab" aria-selected="false">Tyler RAG (in the works)</button>';
    header.insertAdjacentElement('afterend', tabs);

    var view = document.createElement('div');
    view.id = 'sa-rag';
    view.innerHTML =
        '<p>A retrieval-augmented assistant that answers from Tyler\'s resume and project write-ups. It is still in the works.</p>' +
        '<div id="sa-rag-answer" aria-live="polite"></div>' +
        '<div id="sa-rag-rate" hidden><button type="button" data-rating="1" aria-label="Good answer">&#128077;</button> ' +
        '<button type="button" data-rating="-1" aria-label="Bad answer">&#128078;</button></div>' +
        '<form><input type="text" minlength="3" maxlength="400" required placeholder="Ask about Tyler\'s work..." aria-label="Question for Tyler RAG">' +
        '<button type="submit">Ask</button></form>' +
        '<small id="sa-rag-quota">5 questions a day.</small>' +
        '<a href="' + API + '" target="_blank" rel="noopener">Open the full page &#8599;</a>';
    panel.appendChild(view);

    var buttons = tabs.querySelectorAll('button');
    var form = view.querySelector('form');
    var input = form.querySelector('input');
    var send = form.querySelector('button');
    var answer = view.querySelector('#sa-rag-answer');
    var rate = view.querySelector('#sa-rag-rate');
    var thumbs = rate.querySelectorAll('button');
    var quota = view.querySelector('#sa-rag-quota');
    var answerId = null;
    var limit = 5;

    function loadQuota() {
        fetch(API + '/api/quota')
            .then(function (res) { return res.ok ? res.json() : null; })
            .then(function (data) {
                if (!data) return;
                limit = data.limit;
                quota.textContent = data.message || data.remaining + ' of ' + limit + ' questions left today';
            })
            .catch(function () {});
    }

    function post(path, body) {
        return fetch(API + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    }

    buttons.forEach(function (button, index) {
        button.addEventListener('click', function () {
            panel.classList.toggle('rag', index === 1);
            buttons.forEach(function (b, i) { b.setAttribute('aria-selected', String(i === index)); });
            if (index === 1) loadQuota();
        });
    });

    thumbs.forEach(function (thumb) {
        thumb.addEventListener('click', function () {
            post('/api/feedback', { id: answerId, rating: Number(thumb.getAttribute('data-rating')) })
                .then(function (res) {
                    if (res.ok) thumbs.forEach(function (t) { t.setAttribute('aria-pressed', String(t === thumb)); });
                })
                .catch(function () {});
        });
    });

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        send.disabled = true;
        rate.hidden = true;
        answer.textContent = 'Looking that up...';
        post('/api/chat', { question: input.value })
            .then(function (res) {
                return res.json().then(function (data) {
                    // textContent only: model output is never treated as HTML.
                    answer.textContent = res.ok ? data.answer : data.error;
                    answerId = res.ok ? data.id : null;
                    thumbs.forEach(function (t) { t.setAttribute('aria-pressed', 'false'); });
                    rate.hidden = !answerId;
                });
            })
            .catch(function () {
                answer.textContent = 'The assistant is unavailable right now. Please try again later.';
            })
            .then(function () {
                send.disabled = false;
                loadQuota();
            });
    });
}());
