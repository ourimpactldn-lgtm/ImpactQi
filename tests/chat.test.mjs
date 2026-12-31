import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { buildProfessionalReply, createChatHandler } from '../api/chat.js';

test('returns a more helpful fallback for unsupported questions', () => {
  const reply = buildProfessionalReply('How can I build an AI strategy for my nonprofit?');

  assert.match(reply.toLowerCase(), /verified|email|request a quote/i);
});

test('covers the specific Copilot agent and evaluation scope', () => {
  const reply = buildProfessionalReply('Can you evaluate token usage and grounding in a Copilot Studio agent?');

  assert.match(reply, /knowledge grounding/i);
  assert.match(reply, /token usage/i);
  assert.match(reply, /cost per task/i);
});

test('offers email escalation when it cannot verify an answer', () => {
  const reply = buildProfessionalReply('What are your exact delivery dates for this project?');

  assert.match(reply, /info@impactqi\.online/);
});

test('describes beginner-friendly AI training and group rates', () => {
  const reply = buildProfessionalReply('What AI training do you offer for our team?');

  assert.match(reply, /approachable AI basics/i);
  assert.doesNotMatch(reply, /Bing Chat|VS Code|GitHub Copilot|Microsoft Copilot Studio/i);
  assert.match(reply, /public-sector data analysis and AI experience/i);
  assert.match(reply, /group discounts are available/i);
  assert.match(reply, /request-quote\?service=AI%20Training/i);
});

test('describes trainer qualifications professionally without inventing certifications', () => {
  const reply = buildProfessionalReply('What are the qualifications and credentials of your AI trainers?');

  assert.match(reply, /Microsoft-qualified/i);
  assert.match(reply, /public-sector training/i);
  assert.match(reply, /years of experience in digital transformation/i);
  assert.doesNotMatch(reply, /certified in|certification in|years of experience: \d+/i);
});

test('offers clear service topics without requiring a finished brief', () => {
  const reply = buildProfessionalReply('What services do you offer?');

  assert.match(reply, /AI and digital solutions/i);
  assert.match(reply, /practical training and workshops/i);
  assert.match(reply, /research and evaluation/i);
  assert.match(reply, /no commitment/i);
});

test('summarizes membership benefits briefly without promising coming-soon resources', () => {
  const reply = buildProfessionalReply('What are the benefits of membership?');

  assert.match(reply, /exclusive films and research publications/i);
  assert.match(reply, /training and events are planned/i);
  assert.match(reply, /\/members/i);
  assert.ok(reply.length < 180, `Expected a concise reply, got ${reply.length} characters`);
});

test('gives current monthly and annual membership prices and subscription flow', () => {
  const reply = buildProfessionalReply('How much does membership cost monthly or annually?');

  assert.match(reply, /£6\.99 monthly/i);
  assert.match(reply, /£76\.99 annually/i);
  assert.match(reply, /films and research publications/i);
  assert.match(reply, /\/members/i);
  assert.ok(reply.length < 150, `Expected a concise reply, got ${reply.length} characters`);
});

test('distinguishes the newsletter from paid member access', () => {
  const reply = buildProfessionalReply('Is the newsletter the same as membership?');

  assert.match(reply, /homepage newsletter is separate from paid Member Access/i);
  assert.match(reply, /paid membership/i);
  assert.ok(reply.length < 140, `Expected a concise reply, got ${reply.length} characters`);
});

test('makes human escalation easy to request', async () => {
  const originalKey = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  const response = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await handler({ method: 'POST', body: { message: 'Can I speak to the team?' } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.escalate, true);
    assert.match(response.body.reply, /info@impactqi\.online/);
  } finally {
    if (originalKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = originalKey;
  }
});

test('uses the site context and recent conversation for specific questions', async () => {
  const originalKey = process.env.OPENROUTER_API_KEY;
  const originalFetch = global.fetch;
  let requestBody;
  process.env.OPENROUTER_API_KEY = 'test-key';
  global.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'A grounded answer.' } }] }),
    };
  };

  const response = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await handler({
      method: 'POST',
      body: {
        message: 'How do you evaluate an agent?',
        history: [{ role: 'user', content: 'We use Copilot Studio.' }],
      },
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.reply, 'A grounded answer.');
    assert.match(requestBody.messages[0].content, /token consumption/i);
    assert.deepEqual(requestBody.messages[1], { role: 'user', content: 'We use Copilot Studio.' });
    assert.deepEqual(requestBody.messages[2], { role: 'user', content: 'How do you evaluate an agent?' });
  } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = originalKey;
  }
});

test('uses the verified Groq provider when GROQ_API_KEY is configured', async () => {
  const originalFetch = global.fetch;
  let requestUrl;
  let requestOptions;
  global.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'A live AI answer.' } }] }),
    };
  };
  const localHandler = createChatHandler({ env: { GROQ_API_KEY: 'gsk_test_key' } });
  const response = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };

  try {
    await localHandler({ method: 'POST', body: { message: 'Why is the sky blue?' } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.mode, 'ai');
    assert.equal(response.body.reply, 'A live AI answer.');
    assert.equal(requestUrl, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(requestOptions.headers.Authorization, 'Bearer gsk_test_key');
    assert.equal(JSON.parse(requestOptions.body).model, 'openai/gpt-oss-20b');
  } finally {
    global.fetch = originalFetch;
  }
});

test('reports a clear error when the AI provider is not configured', async () => {
  const localHandler = createChatHandler({ env: {} });
  const response = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };

  await localHandler({ method: 'POST', body: { message: 'Why is the sky blue?' } }, response);

  assert.equal(response.statusCode, 503);
  assert.equal(response.body.mode, 'error');
  assert.match(response.body.error, /not configured/i);
  assert.match(response.body.error, /info@impactqi\.online/);
});

test('does not silently fall back to a scripted reply when the AI provider fails', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) });
  const originalError = console.error;
  console.error = () => {};
  const localHandler = createChatHandler({ env: { GROQ_API_KEY: 'gsk_invalid_key' } });
  const response = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };

  try {
    await localHandler({ method: 'POST', body: { message: 'Why is the sky blue?' } }, response);
    assert.equal(response.statusCode, 502);
    assert.equal(response.body.mode, 'error');
    assert.match(response.body.error, /unavailable/i);
    assert.equal(response.body.reply, undefined);
  } finally {
    global.fetch = originalFetch;
    console.error = originalError;
  }
});
