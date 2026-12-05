/* Learning Life — Chat with Admin. Requires the shared Supabase auth client. */
(() => {
  'use strict';
  const TABLE_CONVERSATIONS = 'learning_life_support_conversations';
  const TABLE_MESSAGES = 'learning_life_support_messages';
  const ADMINS_TABLE = 'learning_life_support_admins';
  const BUCKET = 'learning-life-support';
  const $ = id => document.getElementById(id);
  const screen = $('chatAdminScreen') || $('page-chatAdmin');
  if (!screen) return;

  const els = {
    signIn: $('supportSignInPrompt'), layout: $('supportChatLayout'),
    adminList: $('supportAdminList'), list: $('supportConversationList'),
    threadTitle: $('supportThreadTitle'), threadMeta: $('supportThreadMeta'),
    messages: $('supportMessages'), composer: $('supportComposerForm'),
    input: $('supportMessageInput'), file: $('supportAttachmentInput'),
    fileName: $('supportAttachmentName'), send: $('supportSendButton'),
    status: $('supportChatStatus'), resolve: $('supportResolveButton'),
    unread: $('chatAdminUnreadCount'),
  };

  let session = null;
  let isAdmin = false;
  let activeConversation = null;
  let channel = null;
  let busy = false;
  let lastUnreadTotal = 0;

  const client = () => window.sharedSupabase || null;
  const currentUser = () => session?.user || null;
  const say = message => { if (els.status) els.status.textContent = message || ''; };
  const safeText = (value, fallback = '') => String(value ?? fallback);
  const formatTime = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
  };
  const randomId = () => window.crypto?.randomUUID?.() || ('id-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  const fileSafeName = name => safeText(name, 'image').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-90) || 'image';

  function showState(signedIn) {
    els.signIn?.classList.toggle('hidden', signedIn);
    els.layout?.classList.toggle('hidden', !signedIn);
    if (!signedIn) {
      if (els.messages) els.messages.replaceChildren();
      if (els.list) els.list.replaceChildren();
      activeConversation = null;
    }
  }

  async function getOrCreateUserConversation() {
    const user = currentUser();
    if (!user) return null;
    const db = client();
    const found = await db.from(TABLE_CONVERSATIONS).select('*').eq('user_id', user.id).maybeSingle();
    if (found.error) throw found.error;
    if (found.data) return found.data;
    const displayName = localStorage.getItem('learningLifeName') || user.email?.split('@')[0] || 'Learning Life user';
    const created = await db.from(TABLE_CONVERSATIONS).insert({
      user_id: user.id,
      display_name: displayName.slice(0, 80),
      user_email: safeText(user.email).slice(0, 254),
    }).select('*').single();
    if (!created.error) return created.data;
    // A second browser/device may have created the unique conversation concurrently.
    if (created.error.code === '23505') {
      const retry = await db.from(TABLE_CONVERSATIONS).select('*').eq('user_id', user.id).single();
      if (!retry.error) return retry.data;
    }
    throw created.error;
  }

  async function checkAdmin() {
    const user = currentUser();
    if (!user) return false;
    const result = await client().from(ADMINS_TABLE).select('user_id').eq('user_id', user.id).maybeSingle();
    if (result.error) throw result.error;
    return !!result.data;
  }

  function attachRealtime() {
    const db = client();
    if (!db || !currentUser()) return;
    if (channel) db.removeChannel(channel).catch(() => {});
    const uid = currentUser().id;
    channel = db.channel('learning-life-support-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE_MESSAGES }, async payload => {
        const changedConversation = payload.new?.conversation_id || payload.old?.conversation_id;
        if (isAdmin) await loadConversationList();
        if (activeConversation && changedConversation === activeConversation.id) {
          await loadMessages();
          if (payload.new?.sender_id && payload.new.sender_id !== uid) await markRead();
        }
        await updateUnreadCount();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE_CONVERSATIONS }, async () => {
        if (isAdmin) await loadConversationList();
      })
      .subscribe();
  }

  async function updateUnreadCount() {
    const user = currentUser();
    if (!user) return;
    let query = client().from(TABLE_MESSAGES).select('id', { count: 'exact', head: true }).is('read_at', null).neq('sender_id', user.id);
    if (isAdmin) query = query.eq('sender_role', 'user');
    else query = query.eq('sender_role', 'admin');
    const result = await query;
    if (result.error) return;
    lastUnreadTotal = result.count || 0;
    if (els.unread) {
      els.unread.textContent = lastUnreadTotal > 99 ? '99+' : String(lastUnreadTotal);
      els.unread.hidden = lastUnreadTotal < 1;
    }
    const title = document.querySelector('[data-open-page="chatAdmin"], [data-chat-open]');
    if (title) title.classList.toggle('has-unread', lastUnreadTotal > 0);
  }

  async function loadConversationList() {
    if (!isAdmin || !els.list) return;
    const result = await client().from(TABLE_CONVERSATIONS)
      .select('id,user_id,display_name,user_email,status,last_message_at')
      .order('last_message_at', { ascending: false });
    if (result.error) { say('Could not load the support inbox: ' + result.error.message); return; }
    const unreadResult = await client().from(TABLE_MESSAGES)
      .select('conversation_id').eq('sender_role', 'user').is('read_at', null);
    const unreadByConversation = new Map();
    (unreadResult.data || []).forEach(row => unreadByConversation.set(row.conversation_id, (unreadByConversation.get(row.conversation_id) || 0) + 1));
    els.list.replaceChildren();
    if (!result.data?.length) {
      const empty = document.createElement('p'); empty.className = 'support-empty'; empty.textContent = 'No messages yet. New conversations will appear here.'; els.list.append(empty);
      return;
    }
    result.data.forEach(conversation => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'support-conversation-item' + (activeConversation?.id === conversation.id ? ' active' : '');
      const name = document.createElement('strong'); name.textContent = conversation.display_name || conversation.user_email || 'Learning Life user';
      const email = document.createElement('small'); email.textContent = conversation.user_email || ('User ' + conversation.user_id.slice(0, 8));
      const meta = document.createElement('span'); meta.className = 'support-item-meta';
      const state = document.createElement('span'); state.textContent = conversation.status === 'resolved' ? 'Resolved' : 'Open';
      const unread = unreadByConversation.get(conversation.id) || 0;
      const count = document.createElement('b'); count.className = 'support-unread'; count.textContent = unread > 99 ? '99+' : String(unread); count.hidden = unread < 1;
      meta.append(state, count); button.append(name, email, meta);
      button.addEventListener('click', async () => {
        activeConversation = conversation;
        els.list.querySelectorAll('.support-conversation-item').forEach(item => item.classList.toggle('active', item === button));
        updateThreadHeader(); await loadMessages(); await markRead(); await updateUnreadCount();
      });
      els.list.append(button);
    });
  }

  function updateThreadHeader() {
    if (!activeConversation) {
      if (els.composer) els.composer.hidden = isAdmin;
      if (els.threadTitle) els.threadTitle.textContent = isAdmin ? 'Select a conversation' : 'Chat with Admin';
      if (els.threadMeta) els.threadMeta.textContent = isAdmin ? 'Choose a user from the inbox' : 'Your private support conversation';
      if (els.resolve) els.resolve.hidden = true;
      if (isAdmin && els.messages) {
        const empty = document.createElement('p'); empty.className = 'support-empty';
        empty.textContent = 'Choose a conversation from the inbox to read and reply.';
        els.messages.replaceChildren(empty);
      }
      return;
    }
    if (els.composer) els.composer.hidden = false;
    if (els.threadTitle) els.threadTitle.textContent = isAdmin
      ? (activeConversation.display_name || activeConversation.user_email || 'Learning Life user')
      : 'Chat with Admin';
    if (els.threadMeta) els.threadMeta.textContent = isAdmin
      ? (activeConversation.user_email || ('User ' + activeConversation.user_id.slice(0, 8)))
      : 'Private conversation · ' + (activeConversation.status === 'resolved' ? 'Resolved' : 'Open');
    if (els.resolve) {
      els.resolve.hidden = !isAdmin;
      els.resolve.textContent = activeConversation.status === 'resolved' ? 'Reopen' : 'Mark resolved';
    }
  }

  async function loadMessages() {
    if (!activeConversation || !els.messages) return;
    const result = await client().from(TABLE_MESSAGES).select('*')
      .eq('conversation_id', activeConversation.id).order('created_at', { ascending: true }).limit(300);
    if (result.error) { say('Could not load messages: ' + result.error.message); return; }
    els.messages.replaceChildren();
    if (!result.data?.length) {
      const empty = document.createElement('p'); empty.className = 'support-empty';
      empty.textContent = isAdmin ? 'No messages in this conversation yet.' : 'Send a message to start your conversation with the admin.';
      els.messages.append(empty);
      return;
    }
    for (const message of result.data) {
      const mine = message.sender_id === currentUser()?.id;
      const article = document.createElement('article'); article.className = 'support-message' + (mine ? ' mine' : '');
      const bubble = document.createElement('div'); bubble.className = 'support-message-bubble';
      if (message.body) { const body = document.createElement('p'); body.textContent = message.body; bubble.append(body); }
      if (message.attachment_path) {
        const file = await client().storage.from(BUCKET).createSignedUrl(message.attachment_path, 3600);
        if (!file.error && file.data?.signedUrl) {
          const link = document.createElement('a'); link.href = file.data.signedUrl; link.target = '_blank'; link.rel = 'noopener noreferrer';
          const image = document.createElement('img'); image.src = file.data.signedUrl; image.alt = message.attachment_name || 'Attached image'; image.loading = 'lazy';
          link.append(image); bubble.append(link);
        } else {
          const unavailable = document.createElement('small'); unavailable.textContent = 'Attachment unavailable'; bubble.append(unavailable);
        }
      }
      const meta = document.createElement('small'); meta.className = 'support-message-meta';
      const role = message.sender_role === 'admin' ? 'Admin' : (isAdmin ? (activeConversation.display_name || 'User') : 'You');
      let delivery = '';
      if (mine) delivery = message.read_at ? ' · Read' : (message.delivered_at ? ' · Delivered' : ' · Sent');
      meta.textContent = role + ' · ' + formatTime(message.created_at) + delivery;
      bubble.append(meta); article.append(bubble); els.messages.append(article);
    }
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  async function markRead() {
    if (!activeConversation) return;
    const result = await client().rpc('mark_learning_life_support_read', { p_conversation_id: activeConversation.id });
    if (result.error) console.warn('Could not mark support messages read:', result.error.message);
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (busy || !activeConversation || !currentUser()) return;
    const body = els.input.value.trim();
    const file = els.file.files?.[0] || null;
    if (!body && !file) { say('Write a message or attach a screenshot first.'); return; }
    if (body.length > 4000) { say('Messages can contain up to 4,000 characters.'); return; }
    if (file && (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      say('Choose a JPG, PNG, WebP, or GIF image up to 5 MB.'); return;
    }
    busy = true; els.send.disabled = true; say('Sending…');
    let uploadedPath = null;
    try {
      if (file) {
        const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
        uploadedPath = `${activeConversation.id}/${currentUser().id}/${randomId()}.${ext}`;
        const upload = await client().storage.from(BUCKET).upload(uploadedPath, file, { contentType: file.type, upsert: false });
        if (upload.error) throw upload.error;
      }
      const insert = await client().from(TABLE_MESSAGES).insert({
        conversation_id: activeConversation.id,
        sender_id: currentUser().id,
        sender_role: isAdmin ? 'admin' : 'user',
        body,
        attachment_path: uploadedPath,
        attachment_name: file ? fileSafeName(file.name) : null,
      });
      if (insert.error) throw insert.error;
      els.input.value = ''; els.file.value = ''; if (els.fileName) els.fileName.textContent = '';
      if (activeConversation.status === 'resolved' && isAdmin) activeConversation.status = 'open';
      say('Message sent.'); await loadMessages(); await updateUnreadCount();
      if (isAdmin) await loadConversationList();
    } catch (error) {
      if (uploadedPath) await client().storage.from(BUCKET).remove([uploadedPath]).catch(() => {});
      say('Message not sent: ' + (error.message || 'Please try again.'));
    } finally { busy = false; els.send.disabled = false; }
  }

  async function changeStatus() {
    if (!isAdmin || !activeConversation) return;
    const nextStatus = activeConversation.status === 'resolved' ? 'open' : 'resolved';
    const result = await client().rpc('set_learning_life_support_status', {
      p_conversation_id: activeConversation.id, p_status: nextStatus,
    });
    if (result.error) { say('Could not update status: ' + result.error.message); return; }
    activeConversation.status = nextStatus; updateThreadHeader(); await loadConversationList();
    say(nextStatus === 'resolved' ? 'Conversation marked as resolved.' : 'Conversation reopened.');
  }

  async function beginSession(nextSession) {
    session = nextSession || null;
    if (!session?.user) {
      if (channel && client()) client().removeChannel(channel).catch(() => {});
      channel = null; isAdmin = false; showState(false); say('Sign in to message the authorized app administrator.');
      return;
    }
    showState(true); say('Connecting to support…');
    try {
      isAdmin = await checkAdmin();
      els.adminList?.classList.toggle('hidden', !isAdmin);
      activeConversation = null;
      if (isAdmin) {
        updateThreadHeader(); await loadConversationList();
      } else {
        activeConversation = await getOrCreateUserConversation();
        updateThreadHeader(); await loadMessages(); await markRead();
      }
      attachRealtime(); await updateUnreadCount(); say('Connected. Messages are saved to your account.');
    } catch (error) {
      const message = error?.message || 'Check the Supabase chat setup.';
      if (/learning_life_support_admins|schema cache|PGRST205|does not exist/i.test(message)) {
        say('Chat database is not installed or its API schema has not refreshed. First run CHAT-WITH-ADMIN-SUPABASE-SETUP.sql in the Supabase SQL Editor, refresh the schema, then assign your existing account as Admin.');
      } else {
        say('Support chat could not connect: ' + message);
      }
    }
  }

  els.composer?.addEventListener('submit', sendMessage);
  els.file?.addEventListener('change', () => {
    if (els.fileName) els.fileName.textContent = els.file.files?.[0]?.name || '';
  });
  els.resolve?.addEventListener('click', changeStatus);
  $('supportSignInButton')?.addEventListener('click', () => $('sharedAccountSettingsLogin')?.click());
  window.addEventListener('shared-auth-change', event => beginSession(event.detail?.session || null));
  window.addEventListener('learning-life-chat-open', async () => {
    if (!currentUser()) return;
    if (isAdmin) await loadConversationList();
    else if (activeConversation) { await loadMessages(); await markRead(); }
    await updateUnreadCount();
  });

  if (client()) client().auth.getSession().then(({ data, error }) => {
    if (error) say('Could not check sign-in: ' + error.message);
    else beginSession(data?.session || null);
  });
  else say('Supabase is unavailable. Check your internet connection and reload.');
})();
