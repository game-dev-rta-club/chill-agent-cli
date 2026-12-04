import {createLettersMenu} from './letters-menu.js';
import {browserClientId} from './browser-context.js';
import {createActivityControls} from './activity-controls.js';
import {createAgentMenu} from './agent-menu.js';
import {createAgentPresence,presenceMark,presenceLabel} from './agent-presence.js';
import {createLiveStatus} from './live-status.js';
import {createExtensionButtons} from './extension-buttons.js';
import {letterState,rootLetterSummary,letterTabTitle} from './letter-state.js';
import { activityDisplay, commentMarkDisplay, isWaitingOnCheck, showsThink, thinkView, todoMarkup, waitListMarkup, workDisclosure } from './work-ui.js';
import { createGoalView } from './goal-view.js';
import {closeOnOutside} from './outside-close.js';
import { createBriefArrivalTracker } from './brief-navigation.js';
import { briefBody, addCodeCopy, copyCode } from './brief-body.js';
import {renderDiagrams, annotationOffset, annotationTextNodes} from './markdown-view.js';
import { createConversationWindow, EXPANSION_COMMENT_COUNT } from './conversation-window.js';
import { thumbHashOf, thumbHashPicture } from './image-placeholder.js';
import { createReadingPane } from './reading-pane.js';
import {createRuntimeUpdate} from './runtime-update.js';
import {watchNewDevices} from './device-notice.js';
import {createTabIcon} from './tab-icon.js';
import {isRunning} from './goal-state.js';
import {createReferencePreview} from './reference-preview.js';
import {createSkillMenu} from './skill-menu.js';
import {autonomyLevels,autonomyOf} from './autonomy.js';

history.scrollRestoration='manual';
const briefsByGoal = new Map();
const goalMetadata = new Map();
const hasGoal = id => goalMetadata.has(id);
// The comment or Letter numbered `number` in a Goal (C3, L4), or null.
async function fetchNumber(goalId,number){
  const response=await fetch(`/api/goals/${goalId}/numbers/${number}`,{signal:AbortSignal.timeout(12000)});
  if(response.status===404)return null;
  if(!response.ok)throw Error('Could not load this comment.');
  return response.json();
}
const events = [];
const historyPages=new Map();
const letterStatuses=new Map();
const latestBrief = id => briefsByGoal.get(id)?.at(-1);
const latestVersion = id => latestBrief(id)?.version || 0;
const briefAt = (id, version) => briefsByGoal.get(id)?.find(brief => brief.version === version);
const versionRoute = (id,version) => `#/goal/${id}/v${version}`;

const icons = {
  arrow: '<path d="m9 5 7 7-7 7"/>',
  open: '<path d="M14 4h6v6M20 4 10 14M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  comment: '<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z"/>',
  letter: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  pending: '<circle cx="12" cy="12" r="7"/><path d="M12 8v4l3 2"/>',
  send: '<path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="m9 11-4 4 4 4"/>',
  annotate: '<path d="M4 20h16M5 16l11-11 3 3L8 19H5v-3Z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m4 17 5-5 3 3 3-4 5 6"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>',
  expandOlder: '<path d="M12 16V4m-5 5 5-5 5 5M4 20h16"/>',
  expandNewer: '<path d="M12 8v12m-5-5 5 5 5-5M4 4h16"/>',
  mention: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${icons[name]}</svg>`;
// The agent's face (40x40), shared by its avatar and the Autonomy icons.
const agentAntenna = '<path d="M20 9V5l4-2" stroke="#373e42" stroke-width="1.8" fill="none"/><circle cx="25" cy="3" r="2.5" fill="#e4b854"/>';
const agentFace = `<rect x="3.5" y="8.5" width="33" height="29" rx="12" fill="#f3d486" stroke="#373e42" stroke-width="1.5"/>
  <rect x="7" y="14" width="26" height="18" rx="8" fill="#fff9e9"/>
  <path d="M3 20v7m34-7v7" stroke="#373e42" stroke-width="3"/>
  <ellipse cx="10.5" cy="25" rx="2.5" ry="1.5" fill="#efb3a4"/><ellipse cx="29.5" cy="25" rx="2.5" ry="1.5" fill="#efb3a4"/>
  <circle cx="14" cy="21" r="1.8" fill="#373e42"/><circle cx="26" cy="21" r="1.8" fill="#373e42"/>
  <path d="M17 26q3 3 6 0" stroke="#373e42" stroke-width="1.7" stroke-linecap="round" fill="none"/>`;
const agentAvatar = (presence=false) => `<svg class="agent-avatar" viewBox="0 0 40 40" fill="none" aria-hidden="true">
  ${presence?`<path d="M20 9V7l5-2.5" stroke="#373e42" stroke-width="1.8"/><circle class="agent-antenna-light" cx="25" cy="-1" r="5.5"/>
  <circle class="agent-antenna-track" cx="25" cy="-1" r="8"/>
  <circle class="agent-antenna-orbit" cx="25" cy="-1" r="8" pathLength="100" stroke-dasharray="32 68"/>
  <path class="agent-antenna-paused" d="M23 -4v6m4-6v6" stroke="#fff" stroke-width="1.8"/>
  <text class="agent-antenna-unknown" x="25" y="2.5" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">?</text>`:agentAntenna}
  ${agentFace}
  </svg>`;
// Autonomy icons (48x48): the agent with what its level adds around it,
// nothing (Normal), an arrow going round (Auto Continue), a car (Never Stop).
// The effects follow the current colour; the face and wheels keep their own.
const agentIn = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})" stroke="none">${agentAntenna}${agentFace}</g>`;
const autonomyIcons = {
  1: agentIn(9.6, 9.9, .72),
  2: `<path d="M42.79 18.16A20 20 0 1 1 27.47 5.3" stroke-width="2.6"/><path d="M25.2 1.6l5.4 4.2-6.2 2.6z" fill="currentColor" stroke="none"/>${agentIn(9.6, 9.9, .72)}`,
  3: `${agentIn(10, 6.8, .6)}<path d="M0.8 24h4.5M0 30h5M0.8 36h4" stroke-width="2.2"/><path d="M34 25.5l3-6" stroke="#373e42" stroke-width="1.6"/><path d="M7 27.5q0-2 2-2h28.5q3 0 5 3l2.2 3.2q1.3 1.6 1.3 3.3v1.5q0 1.5-1.5 1.5H8.5Q7 38 7 36.5z" fill="currentColor" stroke="none"/><circle cx="43" cy="31" r="1.4" fill="#f3d486" stroke="none"/><circle cx="15" cy="38.5" r="4.6" fill="#373e42" stroke="none"/><circle cx="15" cy="38.5" r="1.6" fill="#fff9e9" stroke="none"/><circle cx="37" cy="38.5" r="4.6" fill="#373e42" stroke="none"/><circle cx="37" cy="38.5" r="1.6" fill="#fff9e9" stroke="none"/>`,
};
const autonomyIcon = level => `<svg class="autonomy-svg" viewBox="0 0 48 48" aria-hidden="true">${autonomyIcons[level]}</svg>`;
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
const attachmentFiles = new Map();
const isImageFile = file => ['image/png', 'image/jpeg', 'image/webp'].includes(file.type);
const fileMarkup = (src, name, className) => src
  ? `<a class="attachment-file ${className}" href="${escapeHTML(src)}" target="_blank" rel="noopener" title="${escapeHTML(name)}">${icon('file')}<span>${escapeHTML(name)}</span></a>`
  : `<span class="attachment-file ${className}" title="${escapeHTML(name)}">${icon('file')}<span>${escapeHTML(name)}</span></span>`;
const main = document.querySelector('#main');
createReferencePreview({root:main,goal:id=>goalMetadata.get(id),fetchNumber:(goalId,number)=>fetchNumber(goalId,number)});
const readingPane = createReadingPane(main,{rectOf:viewportRect});
const keepReadingPosition = readingPane.preserve;
createSkillMenu({root:main, goalId:()=>activeGoalId, escapeHTML});
const announcement = document.querySelector('#announcement');
let toastTimer;
function showToast(text) {
  announcement.textContent=text;
  const toast=document.getElementById('toast');toast.textContent=text;toast.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},4000);
}
const submitting = new Set();
const commentDrafts = new Map();
const noteDrafts = new Map();
const pendingImages = new Map();
const imageReads = new Map();
const openDetails = new Set();
const openReplies = new Set();
const conversationWindow = createConversationWindow();
// Deleted agent comments arrive as tombstones and are not shown.
const conversationFor = id => events.filter(event => event.goalId === id && !event.deletedAt);
function letterTitle(id) {return events.find(e=>e.id===id)?.title||`Letter ${id}`;}
let pendingUpdateId = null;
const hasNewBrief = createBriefArrivalTracker();
const updateNotice = document.querySelector('#update-notice');
const updateNoticeText = document.querySelector('#update-notice-text');
const viewUpdate = document.querySelector('#view-update');
let currentRoute = '';
let activeGoalId = null;
const agentButton=document.getElementById('agent-button');
agentButton.innerHTML=agentAvatar(true);
const tabIcon=createTabIcon(undefined,undefined,document.querySelector('.brand-mark img'));
window.addEventListener('chill-agent-appearance',event=>tabIcon.use(event.detail.tabIcon));
window.addEventListener('chill-agent-presence',event=>{const {routeGoalId,status,wake}=event.detail;tabIcon.set(routeGoalId!==activeGoalId?null:isRunning(status)?'working':isWaitingOnCheck(wake)?'waiting':null);});
const agentPresence=createAgentPresence({button:agentButton,getGoalId:()=>activeGoalId});
// A hidden tab no longer refreshes its Goals, so its title follows the server's count.
let hiddenSummary=null;
const showHiddenSummary=(summary,goalId)=>{hiddenSummary={goalId,summary};if(document.visibilityState!=='visible'&&goalId===activeGoalId)document.title=letterTabTitle(summary);};
// The tab icon turns to the updating arrow while an update runs (seen by this
// page or pushed live) or while the live socket cannot reach chill.
const updating={page:'idle',live:'idle',lost:false};
const showUpdating=change=>{Object.assign(updating,change);tabIcon.updating(updating.page!=='idle'||updating.live!=='idle'||updating.lost);};
const liveStatus=createLiveStatus({getGoalId:()=>activeGoalId,query:()=>clientQuery('?'),onPresence:data=>agentPresence.apply(data),onSummary:showHiddenSummary,
 onUpdate:update=>showUpdating({live:update.phase||'idle'}),onReach:reached=>showUpdating({lost:!reached})});
const agentMenu=createAgentMenu({button:agentButton,panel:document.getElementById('agent-panel'),content:document.getElementById('agent-content'),getGoalId:()=>activeGoalId});
let countsSaves=0;
const lettersMenu=createLettersMenu({button:document.getElementById('letters-button'),panel:document.getElementById('letters-panel'),readReplies,countsChanged:(rootId,counts)=>{countsSaves++;const root=goalMetadata.get(rootId);if(root){goalMetadata.set(rootId,{...root,counts});updateTabTitle();}}});
const extensionButtons=createExtensionButtons({container:document.getElementById('extension-buttons'),getGoalId:()=>activeGoalId,controlsChanged:controls=>lettersMenu.controlsChanged(controls)});
createRuntimeUpdate({button:document.getElementById('runtime-update-button'),announce:showToast,onPhase:phase=>showUpdating({page:phase})});
watchNewDevices();
let activeVersion = null;
let pendingAnchor = null;
let annotationOpen = false;
let editingNote = null;
const annotationSaves = new Set();
const imageNames = new Map();
const visibleNotes = new Map();
const draftKey = (type, id) => `chill-workspace:${type}:${id}`;
function readDraft(type, id) {
  try { return localStorage.getItem(draftKey(type, id)) || ''; } catch { return ''; }
}
function writeDraft(type, id, value) {
  try { if (value) localStorage.setItem(draftKey(type, id), value); else localStorage.removeItem(draftKey(type, id)); } catch { /* Private browsing may block storage. */ }
}
const formKey = (id, type) => `${id}:${type}`;
const imagesFor = type => pendingImages.get(formKey(activeGoalId, type)) || [];
const attachmentIdsFor = item => item?.attachmentIds || [];
const notesKey = (id = activeGoalId) => formKey(id, 'notes');
function notesFor(id = activeGoalId) {
  const key = notesKey(id);
  if (!noteDrafts.has(key)) {
    try {
      const stored = JSON.parse(readDraft('notes', id));
      noteDrafts.set(key, Array.isArray(stored) ? stored : []);
    }
    catch { noteDrafts.set(key, []); }
  }
  return noteDrafts.get(key);
}
function saveNotes(notes, id = activeGoalId) {
  noteDrafts.set(notesKey(id), notes);
  // A local file preview disappears on reload, so its notes cannot be restored alone.
  writeDraft('notes', id, JSON.stringify(notes.filter(note => note.target !== 'attachment')));
}
function noteLabel(note) {
  if(note.kind==='letter')return letterTitle(note.source.eventId);
  return note.kind === 'text' ? note.anchor.quote : note.imageName || imageNames.get(note.imageId) || 'Image';
}
const selectedNotes = (id = activeGoalId) => notesFor(id).filter(note => note.selected !== false);
const noteSourceLabel = note => note.kind==='letter'?'Letter · ':note.source?.kind==='brief'?`Canvas v${note.source.version} · `:note.kind === 'text' ? `${note.source?.field==='title'?'Letter title':'Comment'} ${note.source?.eventId} · ` : '';
function noteImageMarkup(note, preview = false) {
  const images=attachmentIdsFor(note).map(id=>`/api/images/${escapeHTML(id)}`);
  if(note.kind==='image'&&note.source?.kind==='brief'&&note.source.svgIndex!==undefined)images.unshift(`/api/goals/${activeGoalId}/briefs/${Number(note.source.version)}/svg/${Number(note.source.svgIndex)}`);
  return images.map(src => {
    const file = attachmentFiles.get(src.split('/').pop());
    if (file) return fileMarkup(src, file.name, preview ? 'note-file' : 'note-file is-small');
    const img = `<img class="${preview ? 'note-image' : 'note-thumbnail'}" src="${src}" alt="Note attachment">`;
    return preview ? `<a href="${src}" target="_blank" rel="noopener" aria-label="Open note image">${img}</a>` : img;
  }).join('');
}
function notesPanelMarkup(id) {
  const notes = notesFor(id);
  if (!notes.length) return '';
  const count = selectedNotes(id).length;
  return `<div class="notes-panel"><div class="notes-heading"><strong>Annotations <span>${count}/${notes.length}</span></strong>
    <label class="note-check"><input type="checkbox" data-note-all ${count === notes.length ? 'checked' : ''}>All</label></div>
    <ol>${notes.map(note => `<li class="draft-note ${note.selected === false ? 'is-excluded' : ''}" data-draft-note="${escapeHTML(note.id)}">
      <label class="note-check"><input type="checkbox" data-note-toggle="${escapeHTML(note.id)}" ${note.selected === false ? '' : 'checked'} aria-label="Send note: ${escapeHTML(noteLabel(note))}"></label>
      <button type="button" data-action="edit-draft-note" data-note-id="${escapeHTML(note.id)}" title="Open note"><span class="note-target">${escapeHTML(noteSourceLabel(note) + noteLabel(note))}</span><span class="note-summary">${escapeHTML(note.text || (attachmentIdsFor(note).length ? 'Image' : ''))}</span>${noteImageMarkup(note)}${icon('open')}</button>
      <button type="button" class="note-remove" data-action="delete-draft-note" data-note-id="${escapeHTML(note.id)}" aria-label="Delete note: ${escapeHTML(noteLabel(note))}" title="Delete note">${icon('close')}</button></li>`).join('')}</ol></div>`;
}
function updateComposerState() {
  const form = main.querySelector('.conversation-form');
  if (!form) return;
  const busy = submitting.has(formKey(activeGoalId, 'comment')) || annotationSaves.has(notesKey()) || imageReads.has(formKey(activeGoalId, 'comment'));
  form.querySelector('fieldset').disabled = busy;
  const empty = !form.querySelector('textarea').value.trim() && !imagesFor('comment').length && !selectedNotes().length;
  // A darker button says the comment has something to send.
  form.querySelectorAll('[data-submit-mode]').forEach(button => {
    button.disabled = busy;
    button.classList.toggle('ready', !busy && !empty);
  });
  if (!empty) {
    form.querySelector('.empty-reply')?.remove();
    form.querySelector('textarea').removeAttribute('aria-invalid');
  }
  const all = form.querySelector('[data-note-all]');
  if (all) all.indeterminate = selectedNotes().length > 0 && selectedNotes().length < notesFor().length;
}
// added: the ID of a note just added, which glows briefly so it is easy to find.
function updateNotesPanel(added = null) {
  const form = main.querySelector('.conversation-form'), before = form?.offsetHeight ?? null;
  const focused = document.activeElement;
  const focusNoteId = focused?.dataset.noteToggle;
  const focusAll = focused?.hasAttribute('data-note-all');
  const slot = main.querySelector('[data-notes-slot]');
  if (slot) slot.innerHTML = notesPanelMarkup(activeGoalId);
  const nextFocus = focusAll ? slot?.querySelector('[data-note-all]')
    : [...(slot?.querySelectorAll('[data-note-toggle]') || [])].find(input => input.dataset.noteToggle === focusNoteId);
  nextFocus?.focus({preventScroll: true});
  updateComposerState();
  if (form) keepMessagesAboveComposer(form, before);
  if (added) [...(slot?.querySelectorAll('[data-draft-note]') || [])].find(item => item.dataset.draftNote === added)?.classList.add('note-added');
}

function savedNotesMarkup(event) {
  if (!event.annotations?.length) return '';
  return `<ol class="event-notes">${event.annotations.map((note, index) => `<li><button type="button" data-action="locate-note" data-note-ref="event-${event.id}-${index}">
    <span class="note-target">${escapeHTML(noteSourceLabel(note) + noteLabel(note))}</span><span class="note-summary">${escapeHTML(note.text || (attachmentIdsFor(note).length ? 'Image' : ''))}</span>${noteImageMarkup(note)}${icon('arrow')}</button></li>`).join('')}</ol>`;
}

function composerMarkup(id, comment) {
  return `<form class="conversation-form" data-form="comment" data-goal-id="${id}"><fieldset>
    <legend class="sr-only">Comment on this Goal</legend>
    <div class="comment-field"><label class="sr-only" for="conversation-comment">Reply</label>
      <textarea id="conversation-comment" data-input="comment" rows="3" placeholder="Write a comment">${escapeHTML(comment)}</textarea></div>
    ${imageControl('comment')}<div data-notes-slot>${notesPanelMarkup(id)}</div>
    <div class="composer-actions">${autonomyMarkup(id)}<div class="composer-buttons">${imagePicker('comment')}<button type="submit" class="composer-submit comment" data-submit-mode="comment">${icon('comment')}Comment</button></div></div>
  </fieldset></form>`;
}

// Autonomy: the level of the Root's agent, the same on every Goal of the tree.
// The comment row shows it as one button, [icon] name ▾. The button opens the
// page's one Autonomy panel, built like the Color theme panel (theme-menu.js):
// the levels with their descriptions. Choosing a row saves at once, apart from
// any comment, and closes the panel. Levels are stored as numbers, shown by name.
const autonomySaves = new Map();
const autonomyName = level => autonomyLevels[level-1].name;
const autonomyCurrent = level => `<span class="autonomy-current">${autonomyIcon(level)}<span class="autonomy-name">${escapeHTML(autonomyName(level))}</span><svg class="autonomy-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>`;
function autonomyMarkup(id) {
  const level = autonomyOf(goalMetadata.get(id));
  return `<div class="autonomy" data-autonomy data-goal-id="${id}" data-level="${level}"><button type="button" class="autonomy-button" data-autonomy-button aria-haspopup="dialog" aria-expanded="false" aria-controls="autonomy-panel" aria-label="Autonomy: ${escapeHTML(autonomyName(level))}">${autonomyCurrent(level)}</button></div>`;
}
// The panel lives in the body, so the conversation column's scroll box cannot
// clip it; CSS anchors it to the open button (styles.css).
const autonomyPanel = document.createElement('section');
autonomyPanel.id = 'autonomy-panel';
autonomyPanel.className = 'autonomy-panel';
autonomyPanel.hidden = true;
autonomyPanel.setAttribute('role', 'dialog');
autonomyPanel.setAttribute('aria-label', 'Autonomy');
autonomyPanel.innerHTML = `<h2 class="autonomy-heading">Autonomy</h2>
  <div class="autonomy-choices">${autonomyLevels.map(l => `<button type="button" class="autonomy-choice" data-autonomy-level="${l.level}" aria-pressed="false">${autonomyIcon(l.level)}<span class="autonomy-choice-text"><b>${escapeHTML(l.name)}</b><span>${escapeHTML(l.description)}</span></span><span class="autonomy-check" aria-hidden="true">✓</span></button>`).join('')}</div>
  <p class="autonomy-message" role="status"></p>`;
document.body.append(autonomyPanel);
const autonomyMessage = autonomyPanel.querySelector('.autonomy-message');
const autonomyChoices = () => [...autonomyPanel.querySelectorAll('[data-autonomy-level]')];
let autonomyTrigger = null;
const autonomyBox = () => autonomyTrigger?.closest('[data-autonomy]');
const markAutonomy = level => { for (const choice of autonomyChoices()) choice.setAttribute('aria-pressed', String(Number(choice.dataset.autonomyLevel) === level)); };
// Show a level in every comment box of the Root without rendering them again.
function showAutonomy(id, level = autonomyOf(goalMetadata.get(id))) {
  const rootId = rootGoalId(id);
  for (const box of main.querySelectorAll('[data-autonomy]')) {
    if ((box.dataset.goalId !== id && rootGoalId(box.dataset.goalId) !== rootId) || box.dataset.level === String(level)) continue;
    box.dataset.level = String(level);
    const button = box.querySelector('[data-autonomy-button]');
    button.innerHTML = autonomyCurrent(level);
    button.setAttribute('aria-label', `Autonomy: ${autonomyName(level)}`);
  }
  if (autonomyBox()) markAutonomy(Number(autonomyBox().dataset.level));
}
function closeAutonomy(restore = false) {
  if (autonomyPanel.hidden) return;
  autonomyPanel.hidden = true;
  const button = autonomyTrigger;
  autonomyTrigger = null;
  button.setAttribute('aria-expanded', 'false');
  if (restore && button.isConnected) button.focus();
}
function openAutonomy(button) {
  closeAutonomy();
  autonomyTrigger = button;
  markAutonomy(Number(autonomyBox().dataset.level));
  autonomyMessage.textContent = '';
  autonomyPanel.hidden = false;
  button.setAttribute('aria-expanded', 'true');
  autonomyPanel.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
}
async function saveAutonomy(choice) {
  const box = autonomyBox(), id = box.dataset.goalId, level = Number(choice.dataset.autonomyLevel);
  if (level === autonomyOf(goalMetadata.get(id))) { closeAutonomy(true); return; }
  const request = {};
  autonomySaves.set(id, request);
  autonomyMessage.textContent = 'Saving…';
  for (const c of autonomyChoices()) c.disabled = true;
  try {
    const response = await fetch(`/api/goals/${id}/autonomy`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({level}), signal:AbortSignal.timeout(15000)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error);
    // The level belongs to the Root's agent, so every Goal of the tree shows it.
    const rootId = rootGoalId(id);
    for (const goal of goalMetadata.values()) if (goal.id === id || rootGoalId(goal.id) === rootId) goalMetadata.set(goal.id, {...goal, autonomy:result.autonomy});
    showAutonomy(id, result.autonomy);
    autonomyMessage.textContent = '';
    if (autonomyBox() === box) closeAutonomy(true);
  } catch (error) {
    autonomyMessage.textContent = error.name === 'TimeoutError' ? 'Save unconfirmed. Reload to check.' : 'Could not save. Autonomy is unchanged.';
  } finally {
    for (const c of autonomyChoices()) c.disabled = false;
    if (!autonomyPanel.hidden && !autonomyPanel.contains(document.activeElement)) choice.focus({preventScroll:true});
    if (autonomySaves.get(id) === request) autonomySaves.delete(id);
  }
}
main.addEventListener('click', event => {
  const button = event.target.closest?.('[data-autonomy-button]');
  if (!button) return;
  if (autonomyTrigger === button) closeAutonomy(); else openAutonomy(button);
});
autonomyPanel.addEventListener('click', event => {
  const choice = event.target.closest('[data-autonomy-level]');
  if (choice && autonomyBox()?.isConnected && !autonomySaves.has(autonomyBox().dataset.goalId)) void saveAutonomy(choice);
});
closeOnOutside(target => autonomyPanel.contains(target) || Boolean(autonomyTrigger?.contains(target)), () => closeAutonomy());
document.addEventListener('keydown', event => {
  if (autonomyPanel.hidden) return;
  const items = autonomyChoices().filter(b => !b.disabled), at = items.indexOf(document.activeElement);
  if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); closeAutonomy(true); }
  else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && items.length) { event.preventDefault(); items[(at + (event.key === 'ArrowDown' ? 1 : items.length - 1 + (at < 0 ? 1 : 0))) % items.length].focus(); }
  else if (event.key === 'Tab' && items.length && (event.shiftKey ? at <= 0 : at === items.length - 1)) { event.preventDefault(); items[event.shiftKey ? items.length - 1 : 0].focus(); }
}, true);
// A new page renders new comment boxes; the panel does not stay with an old one.
window.addEventListener('hashchange', () => closeAutonomy());

const commentMarks = new Map();
const activityControls=createActivityControls({main,getGoalId:()=>activeGoalId,onChange:()=>{
 if(activeGoalId)updateTimeline(activeGoalId);
 void refreshGoals().catch(()=>{});
}});
const workViews = new Map();
function workMarkup(key, work, live) {
  if (!showsThink(work, live)) return '';
  const view = workDisclosure(workViews.get(key), live);
  workViews.set(key, view);
  const think = thinkView(work.messages, view.all);
  const settings = work.settings?.model ? `<p class="activity-settings">${escapeHTML(work.settings.model)}${work.settings.reasoning ? ` · ${escapeHTML(work.settings.reasoning)}` : ''}</p>` : '';
  return `<details class="work-progress" data-work-id="${escapeHTML(key)}" ${view.open ? 'open' : ''}>
    <summary>Think</summary><div class="work-output" aria-label="Think">${settings}
    ${think.earlier ? `<button type="button" class="work-earlier" data-action="expand-work" data-work-id="${escapeHTML(key)}"><span class="conversation-gap-marker" aria-hidden="true">${icon('expandOlder')}</span><span>${think.earlier} earlier ${think.earlier === 1 ? 'message' : 'messages'}</span></button>` : ''}
    ${think.shown.map(message => `<p class="work-message${think.clamped ? ' work-latest' : ''}"${think.clamped ? ` data-action="expand-work" data-work-id="${escapeHTML(key)}" title="Show all of Think"` : ''}>${escapeHTML(message.text)}</p>`).join('')}
    ${think.less ? `<button type="button" class="work-earlier work-less" data-action="collapse-work" data-work-id="${escapeHTML(key)}">Show less</button>` : ''}
    ${!work.messages.length && !work.todo?.items?.length ? '<p class="work-hint">Thinking…</p>' : ''}
    ${todoMarkup(work.todo)}
    </div></details>`;
}
// The small mark under a comment that still awaits a reply.
function commentMarkMarkup(event) {
  const shown = commentMarkDisplay(commentMarks.get(event.changeId));
  if (!shown) return '';
  return `<p class="comment-mark" data-mark="${shown.state}">${shown.state === 'waiting' ? `<span class="comment-mark-icon">${icon('pending')}</span>` : '<span class="comment-mark-dot" aria-hidden="true"></span>'}<strong>${escapeHTML(shown.label)}</strong>${shown.description ? `<span>${escapeHTML(shown.description)}</span>` : ''}${shown.sendNow ? `<button type="button" class="text-button" data-action="send-now" data-event-id="${event.changeId}" data-goal-id="${event.goalId}">${icon('send')}Send now</button>` : ''}</p>`;
}
// The agent as this Goal shows it: after the conversation while it runs, is
// queued or paused; otherwise where its work ended, before what came later.
const liveActivity=new Set(['running','queued','paused','waiting','background']);
function activityEnd(id) {
  const activity = activityControls.current(), shown = activityDisplay(activity);
  if (!shown || activity.goalId !== id || liveActivity.has(shown.state)) return Infinity;
  return Math.max(Date.parse(activity.work?.startedAt) || 0, ...(activity.work?.messages || []).map(message => Number(message.at) || 0)) || Infinity;
}
// The Waiting list starts closed, its count in view, so it does not push the
// rest down. Goals whose list the user opened stay open while this page does.
const openWaits = new Set();
function activityMarkup(id) {
  const activity = activityControls.current(), shown = activityDisplay(activity);
  const waits = shown?.items || [], waitsClosed = !openWaits.has(id);
  if (!shown || activity.goalId !== id) return '';
  if (activity.in) {
    const title = goalMetadata.get(activity.in)?.title;
    return `<li class="timeline-event activity-event" id="goal-activity">
    <span class="timeline-marker agent" aria-hidden="true">${agentAvatar()}</span>
    <div class="activity-entry" data-state="${shown.state}"><div class="activity-heading"><span class="activity-dot" aria-hidden="true"></span><a href="#/goal/${escapeHTML(activity.in)}">Running in #${escapeHTML(activity.in)}${title ? ` ${escapeHTML(title)}` : ''} →</a></div></div></li>`;
  }
  return `<li class="timeline-event activity-event" id="goal-activity">
    <span class="timeline-marker agent" aria-hidden="true">${agentAvatar()}</span>
    <div class="activity-entry" data-state="${shown.state}"><div class="activity-heading"><span class="activity-dot" aria-hidden="true"></span><strong>${escapeHTML(shown.label)}</strong>${activityControls.controls()}</div>
      ${shown.description ? `<p>${escapeHTML(shown.description)}</p>` : ''}${waits.length ? `<details class="work-progress wait-box" data-wait-goal="${escapeHTML(id)}" ${waitsClosed ? '' : 'open'}><summary>Wait · ${waits.length}</summary><div class="work-output">${waitListMarkup(waits)}</div></details>` : ''}
      ${workMarkup(`goal:${id}:${activity.work?.startedAt || ''}`, activity.work, shown.live)}
    </div></li>`;
}

const timeMarkup = at => `<time datetime="${at.toISOString()}">${at.toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>`;
// A comment's number in its Goal, small beside the time. It opens and copies the
// comment's link; the workspace-wide id, which older text may use, is in the tooltip.
const eventNumberMarkup = event => event.number ? `<a class="event-number" href="#/goal/${escapeHTML(event.goalId)}/activity/${escapeHTML(event.id)}" data-copy-event-link title="${event.type === 'letter' ? 'Letter' : 'comment'} ${escapeHTML(event.number)} · id ${escapeHTML(event.id)} · Copy link">${escapeHTML(event.number)}</a>` : '';
function mentionMarkup(mention) {
  const title = goalMetadata.get(mention.goalId)?.title;
  return `<li class="timeline-event"><span class="timeline-marker" aria-hidden="true">${icon('mention')}</span>
    <p class="mention-entry">Mentioned in <a href="#/goal/${escapeHTML(mention.goalId)}/activity/${escapeHTML(mention.eventId)}">#${escapeHTML(mention.goalId)}${title ? ` ${escapeHTML(title)}` : ''}</a></p></li>`;
}

function replyMarkup(event) {
  return `<div class="event-text markdown-body" data-annotation-reply="${event.id}">${briefBody(event.html || '', {hasGoal, goalId:event.goalId, replyId:event.id, opened:openReplies})}</div>`;
}

// An open Letter offers Done (an empty circle); the user's own Done is a check
// they can press to take back. Other closed Letters say who closed them.
function letterMetaMarkup(event,letter){
  const button=(done,label,title)=>`<button type="button" class="letter-done-button${done?' is-done':''}" data-action="letter-done" data-done="${done?'false':'true'}" data-goal-id="${escapeHTML(event.goalId)}" data-event-id="${event.id}" title="${title}">${icon(done?'check':'circle')}${label}</button>`;
  if(letter.status==='open')return button(false,'Done','Mark this Letter done without replying');
  if(letter.status==='received'&&event.receivedBy==='user')return button(true,'Done','Mark this Letter not done');
  return ['answered','received'].includes(letter.status)?`<span class="answered-label">${letter.status==='received'?'Received':'Replied'}</span>`:'';
}
function timelineMarkup(id) {
  const visible = conversationFor(id);
  const pinned = conversationPins(id, visible);
  const history=historyPages.get(id),end=activityEnd(id);
  let activity=activityMarkup(id);
  const before=event=>{if(!activity||event.at.getTime()<=end)return '';const markup=activity;activity='';return markup;};
  // Mentions older than the loaded history wait until it is loaded.
  const mentions=(goalMetadata.get(id)?.mentions||[]).map(m=>({...m,at:new Date(m.at)})).filter(m=>hasGoal(m.goalId)&&(!history?.hasMore||visible[0]&&m.at>=visible[0].at)).sort((a,b)=>a.at-b.at);
  const mentioned=event=>{let markup='';while(mentions.length&&(!event||mentions[0].at<event.at))markup+=mentionMarkup(mentions.shift());return markup;};
  // Waiting comments reach the agent when its work ends, so they follow the activity.
  let waitingMarkup='';
  const older=history?.hasMore?`<li class="conversation-gap"><button type="button" data-action="load-older-conversation" ${history.loading?'disabled':''}>${history.loading?'Loading…':'Load earlier conversation'}</button></li>`:'';
  return older+conversationWindow.segments(id, visible, pinned).map(segment => {
    if (segment.kind === 'gap') {
      const count = segment.messages.length, first = segment.messages[0].id, last = segment.messages.at(-1).id;
      const step = Math.min(EXPANSION_COMMENT_COUNT,count);
      const control = side => `<button type="button" data-action="expand-conversation" data-side="${side}" data-first-id="${first}" data-last-id="${last}" aria-label="Show ${step} ${side==='top'?'earlier':'later'} ${step===1?'comment':'comments'}"><span class="conversation-gap-marker" aria-hidden="true">${icon(side==='top'?'expandOlder':'expandNewer')}</span></button>`;
      const controls = `${control('top')}${control('bottom')}<span class="conversation-gap-summary">${count} more ${count===1?'comment':'comments'}</span>`;
      return `<li class="conversation-gap" data-gap-first="${first}" data-gap-last="${last}"><div class="conversation-gap-controls">${controls}</div></li>`;
    }
    return segment.messages.map(event => {
    const letter=letterState(event,visible);
    const time=timeMarkup(event.at);
    const waiting = event.author === 'user' && commentMarks.get(event.changeId)?.mark === 'waiting';
    const item = `<li id="event-${event.id}" class="timeline-event comment-event${waiting ? ' is-waiting' : ''}">
      <span class="timeline-marker ${event.author}" aria-hidden="true">${event.author==='agent'?agentAvatar():icon('comment')}</span>
      <article class="timeline-entry${letter?` letter-comment ${['answered','received'].includes(letter.status)?'is-answered':''}`:''}">${letter?`<header class="letter-comment-heading"><h3 class="letter-comment-title">${icon('letter')}<span data-annotation-reply="${event.id}" data-reply-field="title">${escapeHTML(event.title)}</span></h3><div class="letter-comment-meta">${time}${eventNumberMarkup(event)}${letterMetaMarkup(event,letter)}</div></header>`:`<header class="event-meta"><strong>${event.author==='agent'?'Agent':'You'}</strong>${time}${eventNumberMarkup(event)}</header>`}
      ${event.text?replyMarkup(event):''}
      ${savedNotesMarkup(event)}${attachmentIdsFor(event).map(id=>{const src=`/api/images/${escapeHTML(id)}`,file=attachmentFiles.get(id);return file?fileMarkup(src,file.name,'event-file'):`<img class="event-image" src="${src}" alt="Attached image">`;}).join('')}${event.author==='user'?commentMarkMarkup(event):''}</article></li>`;
    if (waiting) { waitingMarkup += item; return ''; }
    return `${before(event)}${mentioned(event)}${item}`;
    }).join('');
  }).join('')+mentioned(null)+activity+waitingMarkup;
}

function conversationPins(id, messages = conversationFor(id)) {
  // Comments that still await a reply stay in view.
  const pinned = new Set(messages.filter(event => commentMarks.get(event.changeId)?.mark).map(event => event.changeId));
  for (const note of notesFor(id)) if(note.source?.kind==='comment')pinned.add(note.source.eventId);
  return pinned;
}
function updateConversationControls(id) {
  const button=main.querySelector('[data-action="collapse-conversation"]');
  if(button)button.hidden=!conversationWindow.canCollapse(id,conversationFor(id),conversationPins(id));
}
function revealConversationEvent(eventId) {
  if (!activeGoalId || !conversationFor(activeGoalId).some(e => e.id === eventId)) return;
  if (!document.getElementById(`event-${eventId}`)) {
    conversationWindow.reveal(activeGoalId,conversationFor(activeGoalId),eventId);
    updateTimeline(activeGoalId);renderAnnotations();
  }
}

let timelineRefreshPending = false;
function interactingWithAnnotation() {
  const selection = selectedText();
  return annotationOpen || imageAreaDialog.open || submitting.size>0 || (selection && !selection.isCollapsed && (main.contains(selection.anchorNode)||briefRoot()?.contains(selection.anchorNode)));
}
const timelineSources=new WeakMap();
function updateTimeline(id) {
  if (interactingWithAnnotation()) { timelineRefreshPending = true; return; }
  timelineRefreshPending = false;
  const timeline = main.querySelector('#timeline-list');
  if (!timeline) return;
  const controlFocus=document.activeElement?.closest('[data-activity-control]')?.closest('.activity-event')?.id;
  const focused = document.activeElement?.closest('[data-work-id], [data-reply-detail]');
  const focusKey = focused?.dataset.workId;
  const replyFocusKey = focused?.dataset.replyDetail;
  const foldFocus=document.activeElement?.closest('[data-action="expand-conversation"], [data-action="collapse-conversation"]')?.dataset;
  const template=document.createElement('template');template.innerHTML=timelineMarkup(id);
  const key=el=>el.id||`gap:${el.dataset.gapFirst}:${el.dataset.gapLast}`;
  const previous=new Map([...timeline.children].map(el=>[key(el),el]));
  const children=[...template.content.children].map(el=>{
    const old=previous.get(key(el)),source=el.outerHTML;
    if(old&&(timelineSources.get(old)||old.outerHTML)===source){timelineSources.set(old,source);return old;}
    timelineSources.set(el,source);return el;
  });
  if(children.length!==timeline.children.length||children.some((child,index)=>child!==timeline.children[index]))
    keepReadingPosition(()=>{timeline.replaceChildren(...children);});
  if(controlFocus)document.getElementById(controlFocus)?.querySelector('[data-activity-control]')?.focus({preventScroll:true});
  void renderDiagrams(timeline,keepReadingPosition);
  updateConversationControls(id);
  if(foldFocus) {
    const control=foldFocus.action==='collapse-conversation'?main.querySelector('[data-action="collapse-conversation"]')
      :timeline.querySelector(`[data-first-id="${foldFocus.firstId}"][data-last-id="${foldFocus.lastId}"][data-side="${foldFocus.side}"]`);
    if(control&&!control.hidden)control.focus({preventScroll:true});
  }
  for (const detail of timeline.querySelectorAll('[data-work-id]')) {
    if (detail.dataset.workId === focusKey) detail.querySelector('summary').focus({preventScroll: true});
  }
  for (const detail of timeline.querySelectorAll('[data-reply-detail]')) {
    if (detail.dataset.replyDetail === replyFocusKey) detail.querySelector('summary').focus({preventScroll: true});
  }
}

const expandedGoals=new Set();
function goalView() {
  const goals=Object.fromEntries([...goalMetadata].map(([id,goal])=>[id,{...goal,
    briefs:briefsByGoal.get(id)||[],conversation:events.filter(e=>e.goalId===id),
    children:[...goalMetadata.values()].filter(g=>g.parentId===id).map(g=>g.id)}]));
  return createGoalView(goals,activeGoalId,expandedGoals);
}
function refreshGoalFrame() {
  updateBrandTarget();
  updateTabTitle();
  const slot=main.querySelector('#goal-frame');
  if(slot&&activeGoalId)keepReadingPosition(()=>{slot.innerHTML=goalView().brief(activeGoalId);});
}
function renderGoal(id,version) {
  const brief=briefAt(id,version),isHTML=brief?.format==='html',body=isHTML?'':briefBody(brief?.html||'',{hasGoal,goalId:id}),view=goalView();
  const imageTemplate=document.createElement('template');imageTemplate.innerHTML=body;
  imageNames.clear();
  imageTemplate.content.querySelectorAll('img').forEach((img,index)=>{
    const imageId=imageIdFromSource(img.getAttribute('src'));
    if(imageId)imageNames.set(imageId,(img.title||img.alt||`Image ${index+1}`).slice(0,200));
  });
  const key=formKey(id,'comment');
  const comment=commentDrafts.get(key)??readDraft('comment',id);commentDrafts.set(key,comment);
  updateTabTitle();
  // On a wide screen the Conversation becomes its own scrolling column beside the rest.
  main.innerHTML=`<div class="goal-layout"><div class="goal-primary"><div id="goal-frame">${view.brief(id)}</div><div class="history-grid">
    <section class="document-section"><div class="section-heading document-heading"><h2>Canvas</h2>${brief?view.pager(id,version):''}</div>
      <article class="surface document-card brief${isHTML?' html-brief':''}" aria-label="Canvas">
        <div class="brief-body markdown-body" ${isHTML?'hidden':''}>${body||'<p class="empty-state">No Canvas yet. You can start the conversation below.</p>'}</div>
      </article>${brief&&version<latestVersion(id)?`<div class="history-notice"><span>Earlier Canvas</span><a href="${versionRoute(id,latestVersion(id))}">View current →</a></div>`:''}
    </section>
    <form class="annotation-form" data-form="annotation" data-goal-id="${id}" data-version="${version}" hidden><fieldset>
      <div class="annotation-heading"><strong data-editor-heading>Annotation</strong><button type="button" class="text-button" data-action="close-annotation" aria-label="Close annotation">✕</button></div><blockquote class="annotation-quote"></blockquote>
      <div class="comment-field"><label class="sr-only" for="annotation-comment">Annotation</label><textarea id="annotation-comment" data-input="annotation" rows="2" placeholder="Add a note"></textarea></div>
      <div data-note-image-slot>${imageControl('annotation')}</div><div class="comment-submit"><button type="button" class="text-button note-delete" data-action="delete-note" hidden>Delete</button>${imagePicker('annotation')}<button class="action action-primary" type="submit" value="save">Save</button><button class="action action-primary note-comment" type="submit" value="comment" hidden>Comment</button></div>
    </fieldset></form></div></div>
    <section class="conversation" data-scroll-pane><div class="section-heading conversation-heading"><h2>Conversation</h2><button type="button" class="text-button" data-action="collapse-conversation" hidden>Collapse earlier</button></div>
      <ol class="timeline" id="timeline-list" aria-label="Conversation">${timelineMarkup(id)}</ol>${composerMarkup(id,comment)}</section></div>`;
  const briefReady=isHTML?mountHTMLBrief(id,version):Promise.resolve();
  for(const child of main.querySelector('#timeline-list').children)timelineSources.set(child,child.outerHTML);
  updateComposerState();updateConversationControls(id);renderAnnotations();
  return Promise.all([briefReady,renderDiagrams(main,keepReadingPosition)]);
}

function htmlBriefFrame() {return main.querySelector('.html-brief-frame');}
function briefRoot() {return htmlBriefFrame()?.contentDocument?.querySelector('.brief-body')||main.querySelector('.brief-body');}
function annotationSources(selector) {
  return [...main.querySelectorAll(selector),...(htmlBriefFrame()?.contentDocument?.querySelectorAll(selector)||[])];
}
function selectedText() {
  const local=htmlBriefFrame()?.contentWindow?.getSelection();
  return local&&!local.isCollapsed?local:window.getSelection();
}
function clearSelections() {window.getSelection()?.removeAllRanges();htmlBriefFrame()?.contentWindow?.getSelection()?.removeAllRanges();}
function viewportRect(element) {
  const rect=element.getBoundingClientRect(),frame=htmlBriefFrame();
  if(!frame||element.ownerDocument===document)return rect;
  const offset=frame.getBoundingClientRect();
  return {left:rect.left+offset.left,right:rect.right+offset.left,top:rect.top+offset.top,bottom:rect.bottom+offset.top};
}
const scrollInReadingPane = readingPane.reveal;
function mountHTMLBrief(id,version) {
  const frame=document.createElement('iframe');frame.className='html-brief-frame';frame.title='HTML Canvas';
  frame.setAttribute('sandbox','allow-same-origin');frame.src=`/api/goals/${id}/briefs/${version}/document`;
  let ready,started=false;const loaded=new Promise(resolve=>{ready=resolve;});
  let size=()=>{};
  // Set up as soon as the document is parsed: its load waits for every image,
  // and the frame would stay short until then.
  const early=()=>{if(started||!frame.isConnected)return;const doc=frame.contentDocument;if(doc?.readyState!=='loading'&&doc?.querySelector('.brief-body'))void start();else requestAnimationFrame(early);};
  requestAnimationFrame(early);
  frame.addEventListener('load',()=>{if(started)size();else void start();});
  const start=async()=>{
    started=true;
    if(!frame.isConnected){ready();return;}
    const doc=frame.contentDocument,body=doc?.querySelector('.brief-body');if(!body){ready();return;}
    for(const type of ['load','error'])doc.addEventListener(type,imageArrived,true);
    body.querySelectorAll('img[data-image-placeholder]').forEach(img=>{
      if(img.complete){img.removeAttribute('data-image-placeholder');if(!img.dataset.thumbhash)rememberThumbHash(img);return;}
      if(img.dataset.thumbhash)paintPlaceholder(img);else needsThumbHash.add(img);
    });
    body.querySelectorAll('img').forEach((img,index)=>{const imageId=imageIdFromSource(img.getAttribute('src'));if(imageId)imageNames.set(imageId,(img.title||img.alt||`Image ${index+1}`).slice(0,200));});
    size=()=>{if(frame.isConnected)keepReadingPosition(()=>{frame.style.height=`${Math.ceil(Math.max(doc.body.getBoundingClientRect().height,body.scrollHeight))+1}px`;});};
    const observer=new ResizeObserver(size);observer.observe(body);
    for(const type of ['wheel','touchmove','keydown'])doc.addEventListener(type,briefScrollIntent,{passive:true});
    doc.addEventListener('selectionchange',updateSelectionAction);
    // The Canvas and the page each keep a selection; only the one the user is making counts.
    doc.addEventListener('pointerdown',()=>window.getSelection()?.removeAllRanges());
    // Do not rely only on selectionchange timing across frame focus changes.
    // Read the completed selection as well, without moving focus out of the Canvas.
    doc.addEventListener('pointerup',updateSelectionAction);
    doc.addEventListener('keyup',updateSelectionAction);
    doc.addEventListener('toggle',()=>renderAnnotations(),true);
    addCodeCopy(body);
    doc.addEventListener('click',event=>{
      const copy=event.target.closest('[data-action="copy-code"]');if(copy){event.preventDefault();void copyCode(copy);return;}
      const mark=event.target.closest('.annotation-mark, .image-note-box');
      if(mark){event.preventDefault();openNoteReference(mark.dataset.noteRef);return;}
      const image=event.target.closest('[data-action="annotate-image"]');if(image){event.preventDefault();openImageSelection(image.dataset);return;}
      // Clicking the image or diagram itself opens the same annotation screen, shown large.
      const picture=event.target.closest('.annotatable-image')?.querySelector(':scope > [data-action="annotate-image"]');
      if(picture&&!event.target.closest('button')){event.preventDefault();openImageSelection(picture.dataset);return;}
      const link=event.target.closest('a[href]');if(!link)return;event.preventDefault();
      // A link to a Goal (#N) moves this page there; any other link opens a new tab.
      const route=link.getAttribute('href');if(route.startsWith('#/')){location.hash=route;return;}
      window.open(link.href,'_blank','noopener,noreferrer');
    });
    doc.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('.annotation-mark')){event.preventDefault();event.target.click();}});
    doc.addEventListener('keydown',annotateKey);
    renderAnnotations();size();
    // Stop observers when the route replaces this frame.
    const cleanup=new MutationObserver(()=>{if(!frame.isConnected){observer.disconnect();cleanup.disconnect();}});
    cleanup.observe(main,{childList:true,subtree:true});
    await doc.fonts.ready;size();ready();
  };
  main.querySelector('.html-brief').append(frame);
  return loaded;
}

function imagePreviewMarkup(type) {
  const saved = type === 'annotation' ? attachmentIdsFor(editingNote).map(id => ({id, url: `/api/images/${id}`, name: attachmentFiles.get(id)?.name})) : [];
  return [...saved, ...imagesFor(type)].map(image => `<div class="image-card">${image.name || image.file && !isImageFile(image.file) ? fileMarkup(image.url, image.name || image.file.name, 'image-file') : `<img src="${escapeHTML(image.url)}" alt="${escapeHTML(image.file?.name || 'Attached image')}">`}
    <button type="button" class="image-remove" data-action="remove-image" data-image-type="${type}" data-image-key="${escapeHTML(image.id)}" aria-label="Remove attachment">×</button></div>`).join('');
}
function imageControl(type) {
  const preview = imagePreviewMarkup(type);
  return `<div class="image-control ${preview ? 'has-image' : ''}" ${preview ? '' : 'hidden'}><div class="image-heading"><strong>Attachments</strong></div>
    <div class="image-preview" data-preview-for="${type}">${preview}</div></div>`;
}
function imagePicker(type) {
  return `<label class="image-pick" data-image-picker="${type}" title="Add an image or file">${icon('image')}<span>Add file</span><input type="file" data-image-type="${type}" multiple class="sr-only"></label>`;
}
function refreshImageControl(type) {
  const control = main.querySelector(`[data-form="${type}"] .image-control`);
  if (control) control.outerHTML = imageControl(type);
  if (type === 'annotation') updateNoteEditorState(); else updateComposerState();
}
function updateNoteEditorState() {
  const form = main.querySelector('.annotation-form');
  if (!form) return;
  const busy = annotationSaves.has(notesKey()) || imageReads.has(formKey(activeGoalId, 'annotation'));
  form.querySelector('fieldset').disabled = busy;
  const empty=!form.querySelector('textarea').value.trim() && !imagesFor('annotation').length && !attachmentIdsFor(editingNote).length;
  form.querySelectorAll('[type="submit"]').forEach(button=>{button.disabled=busy||empty;});
}

async function setPendingImages(type, files) {
  const form = main.querySelector(`[data-form="${type}"]`);
  if (!form) return;
  const key = formKey(activeGoalId, type);
  if (imageReads.has(key) || form.querySelector('fieldset').disabled) return;
  form.querySelector('.save-error')?.remove();
  if (files.some(file => !file.size || file.size > 256 * 1024 * 1024)) {
    showSaveError(form, new Error('Choose a file that is not empty.'));
    return;
  }
  const id = activeGoalId;
  const request = Symbol();
  imageReads.set(key, request);
  if (type === 'annotation') updateNoteEditorState(); else updateComposerState();
  try {
    // Snapshot while the file picker still exists. Mobile photo providers can
    // invalidate the original File before a later fetch tries to read it.
    const snapshots = await Promise.all(files.map(async file => new File([await file.arrayBuffer()], file.name, {type: file.type, lastModified: file.lastModified})));
    if (imageReads.get(key) !== request) return;
    pendingImages.set(key, [...(pendingImages.get(key) || []), ...snapshots.map(file => ({id: crypto.randomUUID(), file, url: isImageFile(file) ? URL.createObjectURL(file) : ''}))]);
    if (activeGoalId === id && form.isConnected) {
      refreshImageControl(type);
      renderAnnotations();
    }
  } catch {
    if (imageReads.get(key) === request && activeGoalId === id && form.isConnected) {
      showSaveError(main.querySelector(`[data-form="${type}"]`), new Error('Could not read this file. Please select it again.'));
    }
  } finally {
    if (imageReads.get(key) === request) {
      imageReads.delete(key);
      if (activeGoalId === id && form.isConnected) {
        const input = main.querySelector(`[data-image-picker="${type}"] input`);
        if (input) input.value = '';
        if (type === 'annotation') updateNoteEditorState(); else updateComposerState();
      }
    }
  }
}

function removePendingImage(type, id = activeGoalId) {
  const key = formKey(id, type);
  imageReads.delete(key);
  const previous = pendingImages.get(key);
  for (const image of previous || []) URL.revokeObjectURL(image.url);
  pendingImages.delete(key);
  if (activeGoalId !== id) return;
  const input = main.querySelector(`[data-image-picker="${type}"] input`);
  if (input) input.value = '';
  if (type === 'comment' && previous && notesFor().some(note => note.target === 'attachment')) {
    saveNotes(notesFor().filter(note => note.target !== 'attachment'));
    renderAnnotations();
    updateNotesPanel();
  }
  refreshImageControl(type);
}
function removeImage(type, imageId) {
  const key = formKey(activeGoalId, type);
  const images = imagesFor(type);
  const removed = images.find(image => image.id === imageId);
  if (removed) URL.revokeObjectURL(removed.url);
  pendingImages.set(key, images.filter(image => image.id !== imageId));
  if (type === 'annotation' && editingNote) {
    editingNote.attachmentIds = attachmentIdsFor(editingNote).filter(id => id !== imageId);
  }
  refreshImageControl(type);
}
const uploadedImages = new WeakMap();
// A saved attachment renders as an image until the browser cannot show it;
// then its name is looked up once and it renders as a file link from then on.
main.addEventListener('error', async event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  const id = /^\/api\/images\/([0-9a-f-]{36})$/.exec(new URL(img.src, location.href).pathname)?.[1];
  if (!id || attachmentFiles.has(id)) return;
  const info = await fetch(`/api/attachments/${id}`).then(response => response.ok ? response.json() : null).catch(() => null);
  if (!info?.name) return;
  attachmentFiles.set(id, {name: info.name, mimeType: info.mimeType});
  if (!img.isConnected) return;
  const attached = img.classList.contains('event-image');
  const template = document.createElement('template');
  template.innerHTML = fileMarkup(`/api/images/${id}`, info.name, attached ? 'event-file' : img.classList.contains('note-thumbnail') ? 'note-file is-small' : 'note-file');
  (img.closest('.annotatable-image') || img).replaceWith(template.content);
}, true);
async function uploadImage(file) {
  if (uploadedImages.has(file)) return uploadedImages.get(file);
  let response;
  try { response = await fetch('/api/images', {method: 'POST', headers: {'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name)}, body: file}); }
  catch { throw new Error('Upload could not connect. Your draft is kept. Check the connection and try again.'); }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.id !== 'string') throw new Error(result.error || 'Could not attach the file. Please try again.');
  if (result.name) attachmentFiles.set(result.id, {name: result.name, mimeType: result.mimeType});
  uploadedImages.set(file, result.id);
  return result.id;
}

const annotationAction = document.createElement('button');
annotationAction.type = 'button';
annotationAction.className = 'annotation-action';
annotationAction.setAttribute('aria-label', 'Annotate selected text');
annotationAction.setAttribute('aria-keyshortcuts', 'E');
// The hint above the button names its key; it replaces the title tooltip.
annotationAction.innerHTML = `${icon('annotate')}<span class="annotation-key-hint" aria-hidden="true">Annotate <kbd>E</kbd></span>`;
annotationAction.hidden = true;
document.body.append(annotationAction);
function hideAnnotationAction() { annotationAction.hidden = true; }
const annotationPreview = document.createElement('div');
annotationPreview.className = 'annotation-preview';
annotationPreview.hidden = true;
document.body.append(annotationPreview);
function hideAnnotationPreview() { annotationPreview.hidden = true; annotationPreview.innerHTML = ''; }


function selectionAnchor() {
  if (!activeGoalId || annotationOpen || imageAreaDialog.open) return null;
  if (submitting.has(formKey(activeGoalId, 'comment'))) return null;
  const selection = selectedText();
  const startNode = selection?.anchorNode;
  const body = (startNode?.nodeType === Node.ELEMENT_NODE ? startNode : startNode?.parentElement)?.closest('.brief-body, [data-annotation-reply]');
  if (!body || !selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!body.contains(range.startContainer) || !body.contains(range.endContainer)) return null;
  if ((range.startContainer.parentElement?.closest('[data-annotation-ignore]')) || range.endContainer.parentElement?.closest('[data-annotation-ignore]')) return null;
  const base = Number(body.dataset.replyOffset || 0);
  const start = base + annotationOffset(body, range.startContainer, range.startOffset);
  const end = base + annotationOffset(body, range.endContainer, range.endOffset);
  if (end <= start || end - start > 2000) return null;
  const quote = annotationTextNodes(body).map(n => n.textContent).join('').slice(start - base, end - base).trim();
  if (!quote) return null;
  const source = body.dataset.annotationReply ? {kind: 'comment', eventId: Number(body.dataset.annotationReply), ...(body.dataset.replyField==='title'?{field:'title'}:{})} : {kind: 'brief',version:activeVersion};
  // A long line in a code block can run past what its scroll box shows, so the
  // button keeps to the right edge of every box that clips the selection.
  const f=body.ownerDocument===document?null:htmlBriefFrame(),p=f?.getBoundingClientRect(),dx=p?.left||0,dy=p?.top||0,r=range.getBoundingClientRect();
  let clipRight=f?p.left+f.clientLeft+f.clientWidth:Infinity;
  for(let el=range.commonAncestorContainer.nodeType===Node.ELEMENT_NODE?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;el&&el!==body.ownerDocument.documentElement;el=el.parentElement){
    if(getComputedStyle(el).overflowX==='visible')continue;const box=el.getBoundingClientRect();clipRight=Math.min(clipRight,box.left+el.clientLeft+el.clientWidth+dx);
  }
  return {start, end, quote, source, document:body.ownerDocument, clipRight, rect:{left:r.left+dx,right:r.right+dx,top:r.top+dy,bottom:r.bottom+dy}};
}

let selectionActionTimer;
function updateSelectionAction() {
  clearTimeout(selectionActionTimer);
  selectionActionTimer=setTimeout(() => {
    if (annotationOpen || annotationAction.ownerDocument.activeElement === annotationAction) return;
    const anchor = selectionAnchor();
    if (!anchor) { pendingAnchor = null; return hideAnnotationAction(); }
    pendingAnchor = {start: anchor.start, end: anchor.end, quote: anchor.quote, source: anchor.source};
    const viewport = window.visualViewport;
    const leftEdge = viewport?.offsetLeft || 0;
    const rightEdge = Math.min((viewport?.offsetLeft || 0) + (viewport?.width || window.innerWidth), anchor.clipRight) - 8;
    const right = Math.min(anchor.rect.right, rightEdge);
    const left = Math.max(leftEdge, right - 44);
    if (right - left < 24) return hideAnnotationAction();
    annotationAction.style.width = `${right - left}px`;
    const topEdge = Math.max(main.getBoundingClientRect().top, viewport?.offsetTop || 0) + 8;
    const bottomEdge = (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) - 52;
    if (anchor.rect.bottom < topEdge || anchor.rect.top > bottomEdge + 44) return hideAnnotationAction();
    const top=Math.min(Math.max(anchor.rect.bottom + 8, topEdge), bottomEdge);
    // Paint in the selection's own document. WebKit may not repaint a parent
    // overlay above a focused iframe until the user focuses the parent again.
    if(annotationAction.ownerDocument!==anchor.document)anchor.document.body.append(annotationAction);
    const frame=anchor.document===document?null:htmlBriefFrame();
    const frameRect=frame?.getBoundingClientRect();
    annotationAction.style.position=frame?'absolute':'fixed';
    annotationAction.style.left=`${left-(frameRect?.left||0)}px`;
    annotationAction.style.top=`${frame?Math.min(top-frameRect.top,frame.clientHeight-48):top}px`;
    annotationAction.hidden = false;
  }, 60);
}
document.addEventListener('selectionchange',updateSelectionAction);
document.addEventListener('pointerdown',()=>htmlBriefFrame()?.contentWindow?.getSelection()?.removeAllRanges());
annotationAction.addEventListener('pointerdown', event => event.preventDefault());
annotationAction.addEventListener('click', event => {
  event.preventDefault();
  if (!pendingAnchor || !activeGoalId) return;
  hideAnnotationAction();
  const {source, ...anchor} = pendingAnchor;
  openNoteEditor({id: crypto.randomUUID(), kind: 'text', anchor, source, text: ''});
});
// E opens the annotation while its button shows, unless the key types text
// or belongs to a shortcut.
function annotateKey(event) {
  if (event.key.toLowerCase() !== 'e' || event.metaKey || event.ctrlKey || event.altKey || event.isComposing || annotationAction.hidden) return;
  if (event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
  event.preventDefault();
  annotationAction.click();
}
document.addEventListener('keydown', annotateKey);
function openNoteEditor(note) {
  if (annotationSaves.has(notesKey()) || submitting.has(formKey(activeGoalId, 'comment'))) return;
  removePendingImage('annotation');
  editingNote = structuredClone(note);
  annotationOpen = true;
  const form = main.querySelector('.annotation-form');
  form.querySelector('.save-error')?.remove();
  form.hidden = false;
  const answering=note.kind==='letter';
  form.querySelector('[data-editor-heading]').textContent=answering?'Answer':'Annotation';
  form.querySelector('label[for="annotation-comment"]').textContent=answering?'Answer':'Annotation';
  form.querySelector('[data-action="close-annotation"]').setAttribute('aria-label',answering?'Close answer':'Close annotation');
  form.querySelector('.note-comment').hidden=!answering;
  form.querySelector('.annotation-quote').textContent = noteSourceLabel(note) + noteLabel(note);
  const input = form.querySelector('textarea');
  input.value = note.text;
  input.placeholder=answering?'Write your answer':'Add a note';
  form.querySelector('.note-delete').hidden = !notesFor().some(item => item.id === note.id);
  refreshImageControl('annotation');
  clearSelections();
  renderAnnotations(true);
  // Let the browser reveal the focused field when opening its keyboard.
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}
function closeAnnotation() {
  closeImageSelection();
  annotationOpen = false;
  pendingAnchor = null;
  editingNote = null;
  removePendingImage('annotation');
  main.querySelector('.annotation-form')?.setAttribute('hidden', '');
  hideAnnotationAction();
  clearSelections();
  renderAnnotations();
}

const imageAreaDialog = document.createElement('dialog');
imageAreaDialog.className = 'image-area-dialog';
imageAreaDialog.setAttribute('aria-labelledby', 'image-area-heading');
imageAreaDialog.innerHTML = `<div class="annotation-heading"><strong id="image-area-heading">Select an area</strong><button type="button" class="text-button" data-area-close aria-label="Close image selection">✕</button></div>
  <p class="image-area-hint">Drag to select. Drag again to redraw.</p>
  <div class="image-area-workspace"><div class="image-area-stage"><img alt="" draggable="false"><span class="image-area-rect" hidden></span></div></div>
  <div class="image-area-actions"><button type="button" class="text-button" data-area-whole>Whole image</button><button type="button" class="action action-primary" data-area-next disabled>Next</button></div>`;
document.body.append(imageAreaDialog);
const imageAreaStage = imageAreaDialog.querySelector('.image-area-stage');
const imageAreaImage = imageAreaStage.querySelector('img');
const imageAreaBox = imageAreaStage.querySelector('.image-area-rect');
const imageAreaNext = imageAreaDialog.querySelector('[data-area-next]');
const imageAreaWhole = imageAreaDialog.querySelector('[data-area-whole]');
let imageSelection = null, imageDrawing = null;

function updateImageSelection() {
  const area = imageSelection?.rect;
  imageAreaBox.hidden = !area;
  if (area) positionArea(imageAreaBox, area);
  imageAreaNext.disabled = !area || Boolean(imageDrawing);
}
// An image in the Canvas keeps the Canvas version, so its note shows on that version only.
function openImageSelection({imageId,svgIndex,canvas}) {
  if (annotationSaves.has(notesKey()) || submitting.has(formKey(activeGoalId, 'comment'))) return;
  hideAnnotationAction(); hideAnnotationPreview();
  clearSelections();
  const svg=svgIndex===undefined?null:briefRoot()?.querySelector(`svg[data-brief-svg="${Number(svgIndex)}"]`);
  const source=svg?{kind:'brief',version:activeVersion,svgIndex:Number(svgIndex)}:canvas?{kind:'brief',version:activeVersion}:null;
  imageSelection = {...(source?{source}:{}),...(svg?{}:{imageId}), imageName: svg?(svg.getAttribute('aria-label')||svg.querySelector('title')?.textContent||`Diagram ${Number(svgIndex)+1}`).slice(0,200):imageNames.get(imageId) || 'Image', goalId: activeGoalId, version: activeVersion, rect: null};
  imageDrawing = null;
  imageAreaWhole.disabled = true;
  imageAreaDialog.querySelector('.image-area-hint').textContent = 'Drag to select. Drag again to redraw.';
  imageAreaImage.alt = imageSelection.imageName;
  // A diagram served as an image may have no size of its own; it fills the dialog.
  imageAreaStage.classList.toggle('is-vector', Boolean(svg));
  imageAreaImage.src = svg?`/api/goals/${activeGoalId}/briefs/${activeVersion}/svg/${source.svgIndex}`:`/api/images/${imageId}`;
  updateImageSelection();
  imageAreaDialog.showModal();
}
function closeImageSelection() {
  imageDrawing = null;
  imageSelection = null;
  if (imageAreaDialog.open) imageAreaDialog.close();
}
imageAreaImage.addEventListener('load', () => { imageAreaWhole.disabled = false; });
imageAreaImage.addEventListener('error', () => {
  imageAreaDialog.querySelector('.image-area-hint').textContent = 'Could not load image. Close and try again.';
});
imageAreaDialog.querySelector('[data-area-close]').addEventListener('click', closeImageSelection);
imageAreaDialog.addEventListener('cancel', event => { event.preventDefault(); closeImageSelection(); });
// A click outside the window closes it, as ✕ does. The backdrop is the dialog
// itself, so only a press and release both beyond its box count: a selection
// dragged past the edge keeps the window open.
const outsideImageArea = event => {
  const box = imageAreaDialog.getBoundingClientRect();
  return event.target === imageAreaDialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
};
let imageAreaPressedOutside = false;
imageAreaDialog.addEventListener('pointerdown', event => { imageAreaPressedOutside = outsideImageArea(event); });
imageAreaDialog.addEventListener('click', event => {
  if (imageAreaPressedOutside && outsideImageArea(event)) closeImageSelection();
  imageAreaPressedOutside = false;
});
imageAreaWhole.addEventListener('click', () => {
  if (!imageSelection) return;
  imageSelection.rect = {x: 0, y: 0, width: 1, height: 1};
  updateImageSelection();
});
imageAreaNext.addEventListener('click', () => {
  if (!imageSelection?.rect || imageDrawing) return;
  const selection = imageSelection;
  closeImageSelection();
  if (selection.goalId !== activeGoalId || selection.version !== activeVersion) return;
  openNoteEditor({id: crypto.randomUUID(), kind: 'image', ...(selection.source?{source:selection.source}:{}),...(selection.imageId?{imageId:selection.imageId}:{}), imageName: selection.imageName, rect: selection.rect, text: ''});
});
function imagePoint(event) {
  const bounds = imageAreaImage.getBoundingClientRect();
  const unit = value => Math.max(0, Math.min(1, value));
  return {x: unit((event.clientX - bounds.left) / bounds.width), y: unit((event.clientY - bounds.top) / bounds.height)};
}
function moveImageSelection(event) {
  if (!imageDrawing || imageDrawing.pointerId !== event.pointerId || !imageSelection) return;
  const point = imagePoint(event), start = imageDrawing.start;
  imageSelection.rect = {x: Math.min(start.x, point.x), y: Math.min(start.y, point.y), width: Math.abs(point.x - start.x), height: Math.abs(point.y - start.y)};
  updateImageSelection();
}
imageAreaStage.addEventListener('pointerdown', event => {
  if (!imageSelection || imageDrawing || !event.isPrimary || event.button !== 0 || !imageAreaImage.complete || !imageAreaImage.naturalWidth) return;
  event.preventDefault();
  imageDrawing = {pointerId: event.pointerId, start: imagePoint(event), previous: imageSelection.rect};
  imageAreaStage.setPointerCapture(event.pointerId);
  moveImageSelection(event);
});
imageAreaStage.addEventListener('pointermove', moveImageSelection);
imageAreaStage.addEventListener('pointerup', event => {
  if (!imageDrawing || imageDrawing.pointerId !== event.pointerId || !imageSelection) return;
  moveImageSelection(event);
  const bounds = imageAreaImage.getBoundingClientRect(), area = imageSelection.rect;
  if (area.width * bounds.width < 8 || area.height * bounds.height < 8) imageSelection.rect = imageDrawing.previous;
  imageDrawing = null;
  updateImageSelection();
});
function cancelImageDrawing(event) {
  if (!imageDrawing || imageDrawing.pointerId !== event.pointerId || !imageSelection) return;
  imageSelection.rect = imageDrawing.previous;
  imageDrawing = null;
  updateImageSelection();
}
imageAreaStage.addEventListener('pointercancel', cancelImageDrawing);
imageAreaStage.addEventListener('lostpointercapture', cancelImageDrawing);

function imageIdFromSource(source) {
  try { return /^\/api\/images\/([0-9a-f-]{36})$/.exec(new URL(source, location.origin).pathname)?.[1] || null; }
  catch { return null; }
}
// Reserve each saved image's box from its size and show a placeholder until
// the image arrives, so slow images do not hold up or shift the page.
const imageSizes = new Map(), sizeWaiting = new Set();
let sizeRequest = null;
function reserveImage(img) {
  const id = imageIdFromSource(img.getAttribute('src'));
  if (!id || img.hasAttribute('data-image-placeholder')) return;
  if (!imageSizes.has(id)) { sizeWaiting.add(img); requestImageSizes(); return; }
  const size = imageSizes.get(id);
  if (!size) return;
  // An image already here needs no placeholder, but may still lack its colours.
  if (img.complete) { if (!size.thumbhash) rememberThumbHash(img); return; }
  // A thumbnail keeps its fixed box; others take the image's shape within their maximum height.
  if (!img.classList.contains('note-thumbnail') && !img.getAttribute('width') && !img.getAttribute('height')) {
    const scale = Math.min(1, parseFloat(getComputedStyle(img).maxHeight) / size.height || 1);
    img.width = Math.round(size.width * scale); img.height = Math.round(size.height * scale);
    img.setAttribute('data-image-reserved', '');
  }
  img.setAttribute('data-image-placeholder', '');
  if (size.thumbhash) { img.dataset.thumbhash = size.thumbhash; paintPlaceholder(img); }
  else needsThumbHash.add(img);
}
// Show the image's own colours, blurred; the first browser to load an image
// without them works them out and saves them for everyone after.
const needsThumbHash = new WeakSet(), savedThumbHashes = new Set();
function paintPlaceholder(img) {
  try { img.style.background = `center / cover no-repeat url("${thumbHashPicture(img.dataset.thumbhash)}")`; }
  catch { /* Keep the plain placeholder. */ }
}
function rememberThumbHash(img) {
  const id = imageIdFromSource(img.getAttribute('src'));
  if (!id || savedThumbHashes.has(id) || !img.naturalWidth) return;
  savedThumbHashes.add(id);
  try {
    const thumbhash = thumbHashOf(img);
    if (imageSizes.get(id)) imageSizes.set(id, {...imageSizes.get(id), thumbhash});
    void fetch('/api/image-thumbhashes', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({id, thumbhash})}).catch(() => {});
  } catch { /* Leave it for the next browser. */ }
}
function requestImageSizes() {
  if (sizeRequest) return;
  sizeRequest = Promise.resolve().then(async () => {
    const waiting = [...sizeWaiting], ids = [...new Set(waiting.map(img => imageIdFromSource(img.getAttribute('src'))))].filter(id => !imageSizes.has(id));
    sizeWaiting.clear();
    let sizes = {};
    try { if (ids.length) sizes = (await (await fetch(`/api/image-sizes?ids=${ids.join(',')}`)).json()).sizes || {}; } catch { /* Show the image without a placeholder. */ }
    ids.forEach(id => imageSizes.set(id, sizes[id] || null));
    sizeRequest = null;
    waiting.forEach(img => { if (img.isConnected) reserveImage(img); });
    if (sizeWaiting.size) requestImageSizes();
  });
}
// The Canvas frame's images come from another document, so match by selector, not by class.
const imageArrived = event => {
  const img = event.target;
  if (!img?.matches?.('img[data-image-placeholder]')) return;
  img.removeAttribute('data-image-placeholder'); img.style.removeProperty('background');
  if (event.type === 'load' && needsThumbHash.has(img)) rememberThumbHash(img);
};
for (const type of ['load', 'error']) document.addEventListener(type, imageArrived, true);
const reserveImagesIn = node => { if (node.nodeType !== 1) return; if (node.matches('img')) reserveImage(node); else node.querySelectorAll('img').forEach(reserveImage); };
new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(reserveImagesIn))).observe(document.body, {childList: true, subtree: true});
reserveImagesIn(document.body);
function noteEntries() {
  const saved = events.filter(event => event.goalId === activeGoalId).flatMap(event => [
    ...(event.annotations || []).map((note, index) => ({ref: `event-${event.id}-${index}`, note, event})),
  ]);
  const drafts=notesFor().filter(note=>!annotationOpen||note.id!==editingNote?.id).map(note=>({ref:`draft-${note.id}`,note,draft:true}));
  if(annotationOpen&&editingNote)drafts.push({ref:`draft-${editingNote.id}`,note:editingNote,draft:true,editing:true});
  return [...saved,...drafts];
}
function markText(body, anchor, ref, draft, editing) {
  const segments = [];
  let offset = 0;
  for (const node of annotationTextNodes(body)) {
    const end = offset + node.length;
    if (anchor.start < end && anchor.end > offset) segments.push({node, start: Math.max(0, anchor.start - offset), end: Math.min(node.length, anchor.end - offset)});
    offset = end;
  }
  for (const segment of segments.reverse()) {
    const {node, start, end} = segment;
    if (end < node.length) node.splitText(end);
    const selected = start ? node.splitText(start) : node;
    if (!selected.textContent.trim()) continue;
    const mark = document.createElement('span');
    mark.className = `annotation-mark ${draft ? 'is-draft' : ''}${editing ? ' is-editing' : ''}`;
    mark.dataset.noteRef = ref;
    if(!editing){
      mark.setAttribute('role', 'button');
      mark.tabIndex = 0;
      mark.setAttribute('aria-label', `${draft ? 'Edit' : 'View'} note: ${anchor.quote}`);
    }
    selected.replaceWith(mark);
    mark.append(selected);
  }
}
function renderAnnotations(openingEditor=false) {
  const body = briefRoot();
  if (!body) return;
  if (!openingEditor&&interactingWithAnnotation()) return;
  hideAnnotationPreview();
  annotationSources('.brief-body, [data-annotation-reply]').forEach(source => {
    source.querySelectorAll('.annotation-mark').forEach(mark => mark.replaceWith(...mark.childNodes));
    source.normalize();
  });
  annotationSources('.annotatable-image').forEach(wrapper => wrapper.replaceWith(wrapper.firstElementChild));
  if (CSS.highlights) CSS.highlights.delete('note-annotations');
  visibleNotes.clear();
  const entries = noteEntries();
  entries.forEach(entry => visibleNotes.set(entry.ref, entry));
  for (const entry of entries.filter(item => item.note.kind === 'text').sort((a, b) => b.note.anchor.start - a.note.anchor.start)) {
    const targets = entry.note.source?.kind === 'comment'
      ? main.querySelectorAll(`[data-annotation-reply="${Number(entry.note.source.eventId)}"]`) : entry.note.source?.version===activeVersion?[body]:[];
    for (const target of targets) {
      if(entry.note.source.kind==='comment'&&(target.dataset.replyField||'text')!==(entry.note.source.field||'text'))continue;
      const base = Number(target.dataset.replyOffset || 0);
      markText(target, {...entry.note.anchor, start: entry.note.anchor.start - base, end: entry.note.anchor.end - base}, entry.ref, entry.draft, entry.editing);
    }
  }
  annotationSources('.brief-body img, .brief-body svg[data-brief-svg], .image-preview img, .event-image, [data-annotation-reply] img').forEach(img => {
    const svgIndex=img.dataset.briefSvg===undefined?null:Number(img.dataset.briefSvg);
    const imageId = svgIndex===null?imageIdFromSource(img.src):null;
    const attachment = Boolean(img.closest('.image-preview'));
    if (!imageId && !attachment && svgIndex===null) return;
    // A reply image is named by its alt text unless a Canvas already named it.
    const label = img.closest('[data-annotation-reply]') && (img.title || img.alt);
    if (imageId && label && !imageNames.has(imageId)) imageNames.set(imageId, label.slice(0, 200));
    // A note on a Canvas image shows on the version it was made on, as a text note does.
    const canvas=Boolean(img.closest('.brief-body')),shown=source=>source?.kind==='brief'?canvas&&source.version===activeVersion:!canvas;
    const matching = entries.filter(item => item.note.kind === 'image' && (svgIndex!==null?shown(item.note.source)&&item.note.source.svgIndex===svgIndex:imageId ? item.note.imageId === imageId&&shown(item.note.source) : item.note.target === 'attachment'));
    const bounds=svgIndex!==null?img.getBoundingClientRect():null;
    // Small decorative SVG icons keep their layout; a diagram-sized SVG gets
    // the same control as an uploaded image.
    const editable = (imageId||svgIndex!==null&&bounds.width>=64&&bounds.height>=64) && (img.closest('.brief-body, [data-annotation-reply]')||img.classList.contains('event-image'));
    if (!matching.length && !editable) return;
    const wrapper = document.createElement('span');
    wrapper.className = 'annotatable-image';
    // A width relative to the page (or an SVG without one) would shrink inside
    // the wrapper; the wrapper takes that width instead.
    const width = (img.getAttribute('width') || img.style.width || '').trim();
    if (width.endsWith('%') || svgIndex !== null && !width) { wrapper.classList.add('is-fluid'); wrapper.style.width = width || '100%'; }
    img.replaceWith(wrapper);
    wrapper.append(img);
    for (const entry of matching) {
      const box = document.createElement('button');
      box.type = 'button';
      box.className = `image-note-box ${entry.draft ? 'is-draft' : ''}`;
      box.dataset.noteRef = entry.ref;
      box.setAttribute('aria-label', `${entry.draft ? 'Edit' : 'View'} image note: ${entry.note.text}`);
      positionArea(box, entry.note.rect);
      wrapper.append(box);
    }
    if (editable) {
      const annotate = document.createElement('button');
      annotate.type = 'button';
      annotate.className = 'image-annotate';
      annotate.dataset.action = 'annotate-image';
      if(svgIndex!==null)annotate.dataset.svgIndex=String(svgIndex);else annotate.dataset.imageId = imageId;
      if(canvas)annotate.dataset.canvas='1';
      annotate.setAttribute('aria-label', `Annotate image: ${svgIndex!==null?(img.getAttribute('aria-label')||`Diagram ${svgIndex+1}`):imageNames.get(imageId) || 'Image'}`);
      annotate.title = 'Annotate image';
      annotate.innerHTML = icon('annotate');
      wrapper.append(annotate);
    }
  });
}

function openSavedPreview(entry, element) {
  const {note, event} = entry;
  annotationPreview.innerHTML = `<div class="annotation-heading"><strong>Note</strong><button type="button" class="text-button" data-note-action="close" aria-label="Close note">✕</button></div>
    <blockquote class="annotation-quote">${escapeHTML(noteSourceLabel(note) + noteLabel(note))}</blockquote><p class="event-text">${escapeHTML(note.text)}</p>${noteImageMarkup(note, true)}
    <button type="button" class="text-button" data-note-action="conversation" data-event-id="${event.id}">Conversation ↘</button>`;
  annotationPreview.hidden = false;
  const rect = viewportRect(element);
  annotationPreview.style.left = `${Math.max(6, Math.min(rect.left, window.innerWidth - annotationPreview.offsetWidth - 6))}px`;
  const below = rect.bottom + 8;
  annotationPreview.style.top = `${below + annotationPreview.offsetHeight < window.innerHeight - 6 ? below : Math.max(6, rect.top - annotationPreview.offsetHeight - 8)}px`;
}

function openNoteReference(ref, scroll = false) {
  if(annotationOpen)return;
  const entry = visibleNotes.get(ref);
  if (!entry) return;
  if (entry.note.source?.kind === 'comment') revealConversationEvent(entry.note.source.eventId);
  else if (entry.note.kind === 'image') {
    const source=conversationFor(activeGoalId).find(e=>attachmentIdsFor(e).includes(entry.note.imageId)||String(e.html||'').includes(`/api/images/${entry.note.imageId}`));
    if(source)revealConversationEvent(source.id);
  }
  const target = (entry.note.kind==='letter'?document.getElementById(`event-${entry.note.source.eventId}`):null)
    || annotationSources(`.annotation-mark[data-note-ref="${ref}"], .image-note-box[data-note-ref="${ref}"]`)[0]
    || main.querySelector(`[data-note-ref="${ref}"]`);
  if (scroll && target) {
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    scrollInReadingPane(target);
  }
  if (entry.draft) openNoteEditor(entry.note);
  else if (target) {
    if (scroll) requestAnimationFrame(() => { if (target.isConnected) openSavedPreview(entry, target); });
    else openSavedPreview(entry, target);
  }
}

main.addEventListener('click', event => {
  const mark = event.target.closest('.annotation-mark, .image-note-box');
  if (mark) { event.preventDefault(); openNoteReference(mark.dataset.noteRef); return; }
  // Clicking an attached image itself opens the same annotation screen, shown large.
  const picture = !event.target.closest('button') && event.target.closest('.annotatable-image')?.querySelector(':scope > [data-action="annotate-image"]');
  if (picture) { event.preventDefault(); openImageSelection(picture.dataset); }

});
main.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.annotation-mark')) {
    event.preventDefault(); event.target.click();
  }
});
annotationPreview.addEventListener('click', event => {
  const action = event.target.closest('[data-note-action]');
  if (!action) return;
  if (action.dataset.noteAction === 'conversation') {
    revealConversationEvent(Number(action.dataset.eventId));
    scrollInReadingPane(main.querySelector(`#event-${action.dataset.eventId}`));
  }
  hideAnnotationPreview();
});

function positionArea(element, area) {
  Object.assign(element.style, {left: `${area.x * 100}%`, top: `${area.y * 100}%`,
    width: `${area.width * 100}%`, height: `${area.height * 100}%`});
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeAnnotation();
});
main.addEventListener('scroll', () => { hideAnnotationAction(); updateSelectionAction(); hideAnnotationPreview(); }, {passive: true});
window.addEventListener('resize', () => { hideAnnotationAction(); updateSelectionAction(); hideAnnotationPreview(); });

function updateBrandTarget(){
  const brand=document.querySelector('.brand-link'),target=goalView().brandTarget();
  brand.href=target.href;brand.setAttribute('aria-label',target.label);brand.title=target.label;
}
let tabTitleGeneration=0,letterCountRequest=false;
function markRead(goal,through){
  if(goal.readThrough===undefined||through<=goal.readThrough)return;
  goal.readThrough=through;
  fetch(`/api/goals/${goal.id}/read`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({through})}).catch(()=>{});
}
// Showing a Goal in the front tab reads its replies on every device.
function markActiveRead(){
  const goal=goalMetadata.get(activeGoalId);
  if(goal&&document.visibilityState==='visible')markRead(goal,events.reduce((n,e)=>e.goalId===goal.id&&e.id>n?e.id:n,0));
}
function readReplies(replies){
  const latest=new Map();for(const reply of replies)latest.set(reply.goalId,Math.max(latest.get(reply.goalId)||0,reply.id));
  for(const [id,through] of latest){const goal=goalMetadata.get(id);if(goal)markRead(goal,through);}
  updateTabTitle();
}
function updateTabTitle(){
  tabTitleGeneration++;
  markActiveRead();
  lettersMenu.update([...goalMetadata.values()],events,activeGoalId);
  document.title=letterTabTitle(document.visibilityState!=='visible'&&hiddenSummary?.goalId===activeGoalId?hiddenSummary.summary:rootLetterSummary([...goalMetadata.values()],events,activeGoalId));
}
// A count depends on what this browser chose to show.
const clientQuery=prefix=>{const id=browserClientId();return id?`${prefix}clientId=${id}`:'';};
async function refreshLetterCount(){
  if(!activeGoalId||letterCountRequest)return;
  const id=activeGoalId,generation=tabTitleGeneration;
  letterCountRequest=true;
  try{
    const response=await fetch(`/api/goals/${id}/letters/count${clientQuery('?')}`,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(response.ok){const summary=await response.json();if(id===activeGoalId&&generation===tabTitleGeneration)showHiddenSummary(summary,id);}
  }catch{/* Keep the last known count until the connection returns. */}
  finally{letterCountRequest=false;}
}
// Each Root's own agent, so several agents in one project can be told apart.
const rootAgents=new Map();
function rootAgentMarkup(data){
  if(!data)return '';
  return `${presenceMark(data.status)}<span>${escapeHTML(data.connected===false||!data.name?'No agent':data.name)} · ${escapeHTML(presenceLabel(data.status))}</span>`;
}
function fillRootAgents(){
  for(const slot of main.querySelectorAll('[data-root-agent]')){
    const id=slot.dataset.rootAgent,known=rootAgents.get(id);
    if(known)slot.innerHTML=rootAgentMarkup(known.data);
    if(known&&Date.now()-known.at<10000)continue;
    rootAgents.set(id,{data:known?.data,at:Date.now()});
    fetch(`/api/goals/${id}/agent/presence`,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
      if(!data)return;rootAgents.set(id,{data,at:Date.now()});
      const target=main.querySelector(`[data-root-agent="${CSS.escape(id)}"]`);if(target)target.innerHTML=rootAgentMarkup(data);
    }).catch(()=>{});
  }
}
function renderIndex(){updateTabTitle();main.innerHTML=goalView().index();fillRootAgents();}
let stepFocus=null,routeReady=Promise.resolve();
// The Root whose theme and tab icon the open Goal uses; none on the Goal list.
function rootGoalId(id) {
  let goal=goalMetadata.get(id);
  for(let n=0;goal?.parentId&&goalMetadata.has(goal.parentId)&&n<goalMetadata.size;n++)goal=goalMetadata.get(goal.parentId);
  return goal?.id||null;
}
// The notification worker asks each tab where it is, picks a tab of the
// notified Goal's Root, then moves it to that Goal without reloading it.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    const data = event.data || {};
    if (data.type === 'chill-where') event.ports[0]?.postMessage({hash: location.hash});
    if (data.type === 'chill-open') {
      const target = new URL(data.url, location.origin);
      if (target.origin === location.origin && target.hash.startsWith('#/goal/')) location.hash = target.hash;
    }
  });
  navigator.serviceWorker.startMessages();
}
function renderRoute() {
  hasNewBrief.dismiss();
  closeImageSelection();
  const beforeId=activeGoalId,beforeVersion=activeVersion,top=main.scrollTop;
  annotationOpen=false;pendingAnchor=null;hideAnnotationAction();hideAnnotationPreview();removePendingImage('annotation');editingNote=null;
  main.querySelector('.annotation-form')?.setAttribute('hidden','');
  // Keep the shared action alive before replacing an HTML frame that owns it.
  document.body.append(annotationAction);
  currentRoute=location.hash||'#/goals';
  const match=/^#\/goal\/([1-9][0-9]*)(?:\/v([1-9][0-9]*)|\/(?:letter|activity)\/([1-9][0-9]*))?$/.exec(currentRoute);
  activeGoalId=match&&goalMetadata.has(match[1])?match[1]:null;
  activeVersion=activeGoalId?Number(match[2]||latestVersion(activeGoalId)):null;
  if(activeGoalId&&(match[2]||activeVersion)&&!briefAt(activeGoalId,activeVersion))activeGoalId=null;
  updateTabTitle();
  extensionButtons.themeRootChanged(rootGoalId(activeGoalId));
  lettersMenu.close();
  agentMenu.routeChanged();
  extensionButtons.routeChanged();
  agentPresence.routeChanged();
  liveStatus.routeChanged();
  let ready=Promise.resolve();
  if(activeGoalId) {
    if(match?.[3])conversationWindow.reveal(activeGoalId,conversationFor(activeGoalId),Number(match[3]));
    if(beforeId===activeGoalId&&beforeVersion===activeVersion&&main.querySelector('#goal-frame')) {
      // Letter and Activity links within a Goal do not recreate its iframe.
      refreshGoalFrame();updateTimeline(activeGoalId);renderAnnotations();ready=routeReady;
    }else ready=routeReady=renderGoal(activeGoalId,activeVersion||0);
    main.querySelectorAll('.brief-detail[data-detail-id]').forEach(detail=>{detail.open=openDetails.has(`${activeGoalId}:v${activeVersion}:${detail.dataset.detailId}`);});
  } else if(currentRoute==='#/goals')renderIndex();
  else {main.innerHTML='<div class="not-found"><h1>Goal or Canvas not found</h1><a href="#/goals">Back to Goals</a></div>';}
  readingPane.setTop(beforeId===activeGoalId&&(match?.[2]||match?.[3])?top:0);
  if(activeGoalId&&beforeId!==activeGoalId&&!match?.[3])readingPane.showLatest();
  activityControls.routeChanged();
  void refreshCommentMarks().catch(()=>{});
  if(match?.[3]) {
    const routeFrame=main.firstElementChild,generation=navigationGeneration,interaction=readingPane.interaction;
    // Wait for the Canvas, but don't gate navigation on Activity network traffic.
    // Later Activity/diagram changes preserve the visible target themselves.
    Promise.resolve(ready).then(()=>requestAnimationFrame(()=>{
      if(main.firstElementChild===routeFrame&&navigationGeneration===generation&&readingPane.interaction===interaction)scrollInReadingPane(document.getElementById(`event-${match[3]}`));
    }));
  }
  if(stepFocus) {const nav=main.querySelector('.version-pager');nav?.setAttribute('tabindex','-1');(nav?.querySelector(`[data-version-step="${stepFocus}"]`)||nav)?.focus({preventScroll:true});stepFocus=null;}
  updateBrandTarget();updateNoticeForRoute();
}
function updateNoticeForRoute() {
  const newer=hasNewBrief(activeGoalId,activeVersion,latestVersion(activeGoalId));
  pendingUpdateId=newer?activeGoalId:null;
  updateNotice.hidden=!newer;
  if(newer)updateNoticeText.textContent='Your brief has been updated';
  const historyLink=main.querySelector('.history-notice a');
  if(historyLink)historyLink.href=versionRoute(activeGoalId,latestVersion(activeGoalId));
}
main.addEventListener('click',event=>{
  stepFocus=event.target.closest('[data-version-step]')?.dataset.versionStep||null;
  const letters=event.target.closest('[data-letters]');
  if(letters){
    const view=goalView(),id=letters.dataset.letters,owners=view.descendants(id),paths=owners.filter(n=>n!==activeGoalId&&view.letterCount(n)>0);
    const closing=paths.length>0&&paths.every(n=>expandedGoals.has(n));
    paths.forEach(n=>closing?expandedGoals.delete(n):expandedGoals.add(n));refreshGoalFrame();
    main.querySelectorAll('.letter-row.pending').forEach(row=>{if(owners.includes(row.dataset.letterGoal))row.querySelector('.letter-card').classList.add('letter-highlight');});
    (main.querySelector(`[data-letters="${id}"]`)||main.querySelector(`[data-toggle="${id}"]`))?.focus({preventScroll:true});return;
  }
  const toggle=event.target.closest('[data-toggle]')||(!event.target.closest('a,button')&&event.target.closest('[data-row-toggle]'));
  if(toggle){const id=toggle.dataset.toggle||toggle.dataset.rowToggle;expandedGoals.has(id)?expandedGoals.delete(id):expandedGoals.add(id);refreshGoalFrame();main.querySelector(`[data-toggle="${id}"]`)?.focus({preventScroll:true});}
});

main.addEventListener('toggle', event => {
  const detail = event.target;
  if (detail.open) void renderDiagrams(detail,keepReadingPosition);
  if (detail.matches?.('.reply-detail')) {
    if (!detail.isConnected) return;
    if (detail.open) openReplies.add(detail.dataset.replyDetail); else openReplies.delete(detail.dataset.replyDetail);
    return;
  }
  if (detail.matches?.('.wait-box')) {
    if (!detail.isConnected) return;
    if (detail.open) openWaits.add(detail.dataset.waitGoal); else openWaits.delete(detail.dataset.waitGoal);
    return;
  }
  if (detail.matches?.('.work-progress')) {
    if (!detail.isConnected) return;
    const view = workViews.get(detail.dataset.workId);
    if (view) view.open = detail.open;
    return;
  }
  if (!activeGoalId || !detail.matches?.('.brief-detail[data-detail-id]')) return;
  const key = `${activeGoalId}:v${activeVersion}:${detail.dataset.detailId}`;
  if (detail.open) openDetails.add(key);
  else openDetails.delete(key);
}, true);

// On wide screens the composer sticks to the bottom of the Conversation column.
// When typing grows it, move the column by the same amount so the messages
// above stay visible instead of disappearing under the composer.
// Adding an annotation grows it the same way.
let composerHeight = null;
main.addEventListener('beforeinput', event => {
  if (event.target.dataset?.input === 'comment') composerHeight = event.target.closest('form')?.offsetHeight ?? null;
}, true);
function keepMessagesAboveComposer(form, before) {
  const column = form?.closest('[data-scroll-pane]');
  if (!form || !column || before === null || getComputedStyle(form).position !== 'sticky') return;
  const delta = form.offsetHeight - before;
  // Shrinking needs nothing: the browser already clamps the shorter column.
  if (delta > 0) column.scrollTop += delta;
}

main.addEventListener('input', event => {
  const input = event.target;
  if (input.dataset.input === 'annotation') {
    updateNoteEditorState();
  } else if (input.dataset.input === 'comment' && activeGoalId) {
    commentDrafts.set(formKey(activeGoalId, 'comment'), input.value);
    writeDraft('comment', activeGoalId, input.value);
    updateComposerState();
    const before = composerHeight;
    composerHeight = null;
    keepMessagesAboveComposer(input.closest('form'), before);
  }
});

main.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && event.target.matches('textarea')) {
    event.preventDefault();
    const form=event.target.closest('form');
    const submitter=form?.dataset.form==='annotation'&&editingNote?.kind==='letter'?form.querySelector('button[value="comment"]'):undefined;
    form?.requestSubmit(submitter);
  }
});

main.addEventListener('change', event => {
  if (event.target.matches('[data-note-all], [data-note-toggle]')) {
    const checkbox = event.target;
    saveNotes(notesFor().map(note => checkbox.hasAttribute('data-note-all') || note.id === checkbox.dataset.noteToggle
      ? {...note, selected: checkbox.checked} : note));
    updateNotesPanel();
    return;
  }
  const input = event.target.closest('[data-image-type]');
  if (input?.files?.length) setPendingImages(input.dataset.imageType, [...input.files]);
});

main.addEventListener('click', event => {
  const link = event.target.closest('[data-copy-event-link]');
  if (!link) return;
  navigator.clipboard?.writeText(new URL(link.getAttribute('href'), location.href).href).then(() => showToast(`Copied the link to ${link.title.split(' · ')[0]}`)).catch(() => {});
});

main.addEventListener('paste', event => {
  if (!event.target.matches('textarea')) return;
  const images = [...(event.clipboardData?.files || [])];
  if (images.length) {
    event.preventDefault();
    setPendingImages(event.target.dataset.input === 'annotation' ? 'annotation' : 'comment', images);
  }
});

// Files dropped on the comment or annotation form are attached like Add file.
// A drop anywhere else does nothing: the browser must not leave the page to
// open the file.
const draggingFiles = event => [...(event.dataTransfer?.types || [])].includes('Files');
const dropForm = target => target instanceof Element ? target.closest('form[data-form="comment"], form[data-form="annotation"]:not([hidden])') : null;
const clearDropTarget = () => document.querySelectorAll('.is-drop-target').forEach(form => form.classList.remove('is-drop-target'));
document.addEventListener('dragover', event => {
  if (!draggingFiles(event)) return;
  event.preventDefault();
  const form = dropForm(event.target), open = form && !form.querySelector('fieldset').disabled;
  event.dataTransfer.dropEffect = open ? 'copy' : 'none';
  document.querySelectorAll('.is-drop-target').forEach(other => { if (other !== form) other.classList.remove('is-drop-target'); });
  form?.classList.toggle('is-drop-target', Boolean(open));
});
document.addEventListener('dragleave', event => { if (!event.relatedTarget) clearDropTarget(); });
document.addEventListener('dragend', clearDropTarget);
document.addEventListener('drop', event => {
  if (!draggingFiles(event)) return;
  event.preventDefault();
  clearDropTarget();
  const form = dropForm(event.target), files = [...(event.dataTransfer.files || [])];
  if (form && files.length) setPendingImages(form.dataset.form, files);
});

main.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || !activeGoalId) return;
  if(button.dataset.action==='expand-work'||button.dataset.action==='collapse-work'){
    // Selecting text in the newest message must not open Think.
    if(button.matches('p')&&!window.getSelection()?.isCollapsed)return;
    const view=workViews.get(button.dataset.workId);if(!view)return;
    view.all=button.dataset.action==='expand-work';updateTimeline(activeGoalId);renderAnnotations();return;
  }
  if(button.dataset.action==='copy-code'){void copyCode(button);return;}
  if(button.dataset.action==='load-older-conversation'){
    const id=activeGoalId,state=historyPages.get(id);if(!state?.hasMore||state.loading)return;
    state.loading=true;button.disabled=true;
    try{
      const response=await fetch(`/api/goals/${id}/conversation?before=${state.nextBefore}&limit=30`,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('Could not load earlier conversation.');
      const page=await response.json();page.events.forEach(addEvent);page.answerTargets.forEach(addEvent);
      if(historyPages.get(id)===state){state.hasMore=page.hasMore;state.nextBefore=page.nextBefore;}
      if(activeGoalId===id){updateTimeline(id);renderAnnotations();}
    }catch(error){showToast(error.message);}
    finally{state.loading=false;if(activeGoalId===id)updateTimeline(id);}
    return;
  }
  if (button.dataset.action === 'expand-conversation' || button.dataset.action === 'collapse-conversation') {
    if (annotationOpen || submitting.size) return;
    const messages=conversationFor(activeGoalId),side=button.dataset.side;
    const gap=button.closest('.conversation-gap'),edge=gap?.getBoundingClientRect()[side==='top'?'top':'bottom'],buttonTop=button.getBoundingClientRect().top;
    let added=[];
    if(gap)added=conversationWindow.expand(activeGoalId,messages,Number(button.dataset.firstId),Number(button.dataset.lastId),side);
    else conversationWindow.collapse(activeGoalId,messages);
    updateTimeline(activeGoalId);renderAnnotations();
    if(added.length) {
      const target=document.getElementById(`event-${added[0].id}`);
      const next=[...main.querySelectorAll('.conversation-gap')].find(item=>side==='top'
        ?Number(item.dataset.gapLast)===Number(button.dataset.lastId):Number(item.dataset.gapFirst)===Number(button.dataset.firstId));
      const again=next?.querySelector(`[data-side="${side}"]`);
      // Later comments open below the gap: while some remain, the same button
      // stays under the pointer so it can be pressed again. Otherwise reading
      // starts at the first revealed comment.
      if(side==='bottom'&&again)readingPane.align(again,buttonTop);else readingPane.align(target,edge);
      const focus=again||target?.querySelector('article');
      if(focus){if(focus.tagName==='ARTICLE')focus.tabIndex=-1;focus.focus({preventScroll:true});}
      announcement.textContent=`Showing ${added.length} ${side==='top'?'earlier':'later'} ${added.length===1?'comment':'comments'}.`;
    } else {
      scrollInReadingPane(main.querySelector('.conversation-heading h2'),'nearest');
      main.querySelector('.conversation-heading')?.setAttribute('tabindex','-1');
      main.querySelector('.conversation-heading')?.focus({preventScroll:true});
      announcement.textContent='Earlier comments collapsed.';
    }
    return;
  }
  if (button.dataset.action === 'locate-note') {
    event.preventDefault();
    const entry=visibleNotes.get(button.dataset.noteRef);
    if(entry?.note.source?.kind==='brief'&&entry.note.source.version!==activeVersion){location.hash=versionRoute(activeGoalId,entry.note.source.version);return;}
    openNoteReference(button.dataset.noteRef, true);
    return;
  }
  if (submitting.has(formKey(activeGoalId, 'comment'))) return;
  if (button.dataset.action === 'close-annotation') {
    closeAnnotation();
  } else if (button.dataset.action === 'edit-draft-note') {
    openNoteReference(`draft-${button.dataset.noteId}`, true);
  } else if (button.dataset.action === 'annotate-image') {
    openImageSelection(button.dataset);
  } else if (button.dataset.action === 'delete-draft-note') {
    if (annotationSaves.has(notesKey())) return;
    const noteId = button.dataset.noteId;
    const index = notesFor().findIndex(note => note.id === noteId);
    saveNotes(notesFor().filter(note => note.id !== noteId));
    if (editingNote?.id === noteId) closeAnnotation();
    renderAnnotations(); updateNotesPanel();
    const remaining = main.querySelectorAll('[data-action="delete-draft-note"]');
    (remaining[Math.min(index, remaining.length - 1)] || main.querySelector('#conversation-comment'))?.focus({ preventScroll: true });
    announcement.textContent = 'Note deleted.';
  } else if (button.dataset.action === 'delete-note' && editingNote) {
    saveNotes(notesFor().filter(note => note.id !== editingNote.id));
    closeAnnotation(); renderAnnotations(); updateNotesPanel();
    announcement.textContent = 'Note deleted.';
  } else if (button.dataset.action === 'remove-image') {
    removeImage(button.dataset.imageType, button.dataset.imageKey);
  }
});

async function saveFeedback(id, input) {
  const response = await fetch(`/api/goals/${id}/feedback`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not save feedback.');
  // The Web answers once the comment is saved; its mark is read right after.
  if(activeGoalId===id){void refreshCommentMarks().catch(()=>{});void activityControls.refresh();}
  return { ...result.feedback, at: new Date(result.feedback.updatedAt) };
}

function feedbackRequestId(id, kind, payload) {
  const key = JSON.stringify(payload);
  let previous;
  try { previous = JSON.parse(readDraft(`request-${kind}`, id)); } catch {}
  if (previous?.key === key && previous.id) return previous.id;
  const request = {id: crypto.randomUUID(), key};
  writeDraft(`request-${kind}`, id, JSON.stringify(request));
  return request.id;
}

function addEvent(item) {
  const index=events.findIndex(event=>event.id===item.id);
  if(index!==-1&&events[index].changeId>=item.changeId)return false;
  const event={...item,...(letterStatuses.has(item.id)?{letterStatus:letterStatuses.get(item.id)}:{}),at:new Date(item.updatedAt)};
  if(index===-1)events.push(event);else events[index]=event;
  events.sort((a, b) => a.at - b.at || a.id - b.id);
  return true;
}

function showSaveError(form, error) {
  form.querySelector('.save-error')?.remove();
  const message = document.createElement('p');
  message.className = 'save-error';
  message.setAttribute('role', 'alert');
  message.textContent = error.message;
  form.append(message);
}

function notesPayload(notes, attachmentId) {
  return notes.map(note => {
    const attachment = attachmentIdsFor(note).length ? {attachmentIds: attachmentIdsFor(note)} : {};
    if (note.kind === 'letter') return {...attachment, kind: 'letter', source: note.source, text: note.text};
    if (note.kind === 'text') return {...attachment, kind: 'text', anchor: note.anchor, source: note.source, text: note.text};
    if(note.source?.kind==='brief')return {...attachment,kind:'image',source:note.source,...(note.imageId?{imageId:note.imageId}:{}),imageName:note.imageName,rect:note.rect,text:note.text};
    const imageId = note.target === 'attachment' ? attachmentId : note.imageId;
    if (!imageId) throw new Error('Attach the image before sending its notes.');
    return {...attachment, kind: 'image', imageId, ...(note.imageName ? {imageName: note.imageName} : {}), rect: note.rect, text: note.text};
  });
}

main.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const id = form.dataset.goalId;
  if (!activeGoalId || !briefsByGoal.has(id)) return;
  const version = Number(form.dataset.version);
  if (form.dataset.form === 'annotation') {
    const text = form.querySelector('textarea').value.trim();
    const files = imagesFor('annotation').map(image => image.file);
    if ((!text && !files.length && !attachmentIdsFor(editingNote).length) || !editingNote || annotationSaves.has(notesKey(id)) || imageReads.has(formKey(id, 'annotation')) || submitting.has(formKey(id, 'comment'))) return;
    const note = {...editingNote, text};
    const editor = editingNote;
    const sendNow=note.kind==='letter'&&event.submitter?.value==='comment';
    // Command+Enter submits without a button; a second press then sends the comment.
    const fromShortcut=!event.submitter;
    let focusComment=false;
    annotationSaves.add(notesKey(id));
    updateNoteEditorState(); updateComposerState();
    form.querySelector('.save-error')?.remove();
    try {
      const attachmentIds = [...attachmentIdsFor(note)];
      for (const file of files) attachmentIds.push(await uploadImage(file));
      note.attachmentIds = attachmentIds;
      delete note.attachmentId;
      const notes = notesFor(id).filter(item => item.id !== note.id);
      let entry;
      if(sendNow) {
        const payload={annotations:notesPayload([note])};
        entry=await saveFeedback(id,{...payload,requestId:feedbackRequestId(id,`annotation-${note.id}`,payload)});
        addEvent(entry);writeDraft(`request-annotation-${note.id}`,id,'');
      } else notes.push(note);
      saveNotes(notes, id);
      if (activeGoalId === id && form.isConnected) {
        if (editingNote === editor) closeAnnotation();
        renderAnnotations(); updateNotesPanel(sendNow ? null : note.id);
        if(sendNow) {
          updateTimeline(id);refreshGoalFrame();renderAnnotations();
          scrollInReadingPane(document.getElementById(`event-${entry.id}`),'nearest');
          announcement.textContent='Comment saved.';
        } else {
          showToast('Added to your comment.');
          focusComment=fromShortcut&&editingNote===null;
        }
      }
    } catch (error) {
      if (editingNote === editor) showSaveError(form, error);
    } finally {
      annotationSaves.delete(notesKey(id));
      if (activeGoalId === id && form.isConnected) { updateNoteEditorState(); updateComposerState(); }
      // The comment fieldset is enabled again only now.
      if (focusComment && activeGoalId === id && !editingNote) main.querySelector(`form[data-form="comment"][data-goal-id="${id}"] textarea`)?.focus({preventScroll:true});
    }
    return;
  }
  if (form.dataset.form !== 'comment') return;
  const key = formKey(id, 'comment');
  if (submitting.has(key) || annotationSaves.has(notesKey(id)) || imageReads.has(key)) return;
  const text=form.querySelector('textarea').value.trim();
  const files=imagesFor('comment').map(image=>image.file);
  const notes=structuredClone(selectedNotes());
  if(!text&&!files.length&&!notes.length){showSaveError(form,new Error('Write a comment or add an image or annotation.'));form.querySelector('textarea').focus();return;}
  form.querySelector('textarea').removeAttribute('aria-invalid');
  submitting.add(key);
  closeAnnotation();
  updateComposerState();
  form.querySelector('.save-error')?.remove();
  try {
    const attachmentIds = [];
    for (const file of files) attachmentIds.push(await uploadImage(file));
    const attachmentId = attachmentIds[0];
    const payload = {text, annotations: notesPayload(notes, attachmentId), ...(attachmentIds.length ? {attachmentIds} : {})};
    const entry = await saveFeedback(id, {requestId: feedbackRequestId(id, 'comment', payload), ...payload});
    addEvent(entry);
    writeDraft('request-comment', id, '');
    commentDrafts.delete(key);
    writeDraft('comment', id, '');
    const sent = new Set(notes.map(note => note.id));
    // Off notes survive, including notes on an image sent with this reply.
    saveNotes(notesFor(id).filter(note => !sent.has(note.id)).map(note => {
      if (note.target !== 'attachment' || !attachmentId) return note;
      const {target, ...saved} = note;
      return {...saved, imageId: attachmentId};
    }), id);
    removePendingImage('comment', id);
    if (activeGoalId !== id) return;
    const currentForm = main.querySelector('.conversation-form');
    currentForm.querySelector('textarea').value = '';
    updateNotesPanel();
    updateTimeline(id);
    refreshGoalFrame();
    renderAnnotations();
    scrollInReadingPane(document.getElementById(`event-${entry.id}`),'nearest');
    announcement.textContent = 'Comment saved.';
  } catch (error) {
    if (activeGoalId === id) showSaveError(main.querySelector('.conversation-form'), error);
  } finally {
    submitting.delete(key);
    if (activeGoalId === id) {updateComposerState();updateTimeline(id);renderAnnotations();}
  }
});

main.addEventListener('click', async event => {
  const button = event.target.closest('[data-action="letter-done"]');
  if (!button) return;
  button.disabled = true;
  try {
    const done = button.dataset.done === 'true';
    const response = await fetch(`/api/goals/${button.dataset.goalId}/letters/${button.dataset.eventId}/done`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({done})});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not change the Letter.');
    // Show it at once on the event as the Web loaded it (rendered text, number);
    // the next poll brings the same change.
    const shown = events.find(e => e.id === result.id);
    if (!shown) return;
    const {receivedAt, receivedBy, letterStatus, ...rest} = shown, status = {id: shown.id, status: 'open', lastAnswerId: null};
    if (!done) letterStatuses.set(shown.id, status);
    const next = done ? {...shown, changeId: result.changeId, receivedAt: result.receivedAt, receivedBy: result.receivedBy} : {...rest, changeId: result.changeId};
    if (addEvent(next) && activeGoalId) {updateTimeline(activeGoalId); renderAnnotations(); void refreshLetterCount();}
  } catch (error) { announcement.textContent = error.message; button.disabled = false; }
});

main.addEventListener('click', async event => {
  const button = event.target.closest('[data-action="send-now"]');
  if (!button) return;
  button.disabled = true;
  try {
    const response = await fetch(`/api/goals/${button.dataset.goalId}/comments/${button.dataset.eventId}/send-now`, {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not send now.');
    await refreshCommentMarks();
  } catch (error) { announcement.textContent = error.message; }
  finally { button.disabled = false; }
});

document.addEventListener('click', event => {
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    main.focus({preventScroll: true});
    return;
  }
  const link = event.target.closest('a[href^="#/"]');
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && link.hash === currentRoute) {
    event.preventDefault();
    const letter=/\/letter\/([1-9][0-9]*)$/.exec(currentRoute);
    if(letter){scrollInReadingPane(document.getElementById(`event-${letter[1]}`));return;}
    readingPane.setTop(0);
    main.querySelector('h1')?.focus({preventScroll: true});
  }
});
let navigationGeneration=0;
async function navigate({refresh=true}={}){
  const generation=++navigationGeneration,target=location.hash;
  const match=/^#\/goal\/([1-9][0-9]*)(?:\/v([1-9][0-9]*))?/.exec(target);
  try{
    // The latest Canvases and tree are already in memory. Never put a network
    // round trip in front of a normal move through the workspace.
    if(match&&!goalMetadata.has(match[1]))await loadStoredGoals();
    if(match?.[2]){
      const brief=briefAt(match[1],Number(match[2]));
      if(brief&&brief.html===undefined){
        announcement.textContent='Loading earlier Canvas…';
        const response=await fetch(`/api/goals/${match[1]}/briefs/${match[2]}`,{signal:AbortSignal.timeout(12000)});
        if(!response.ok)throw Error('Could not load this Canvas. Your draft is kept.');
        const loaded=await response.json();
        Object.assign(briefAt(match[1],Number(match[2]))||brief,loaded);
      }
    }
    // C3 / L4 links name a comment by its number in the Goal: open it by its id.
    const numberLink=/^#\/goal\/([1-9][0-9]*)\/number\/([1-9][0-9]*)$/.exec(target);
    if(numberLink){
      const event=await fetchNumber(numberLink[1],numberLink[2]);
      if(!event)throw Error(`#${numberLink[1]} has no comment ${numberLink[2]}.`);
      if(!events.some(e=>e.id===event.id))addEvent(event);
      if(generation===navigationGeneration&&location.hash===target)location.replace(`#/goal/${numberLink[1]}/activity/${event.id}`);
      return;
    }
    // Letter and Activity links (from Search too) may name an event older than the loaded window.
    const letterLink=/^#\/goal\/([1-9][0-9]*)\/(letter|activity)\/([1-9][0-9]*)$/.exec(target);
    if(letterLink&&!events.some(e=>e.id===Number(letterLink[3]))){
      const response=await fetch(`/api/goals/${letterLink[1]}/events/${letterLink[3]}`,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error(letterLink[2]==='letter'?'Could not load this Letter.':'Could not load this Comment.');
      addEvent(await response.json());
    }
    if(generation!==navigationGeneration||location.hash!==target)return;
    renderRoute();announcement.textContent='';
    if(refresh)void refreshGoals().catch(()=>{announcement.textContent='Showing the last update. Reconnecting…';});
  }catch(error){if(generation===navigationGeneration)showToast(error.message);}
}
window.addEventListener('hashchange',navigate);

// Only real interaction renews the server's idle timeout. The update polls below
// intentionally do not, so leaving a tab open cannot keep the server alive forever.
let lastInteractionSent = 0;
function reportInteraction(event) {
  if (!event.isTrusted || document.visibilityState !== 'visible' || Date.now() - lastInteractionSent < 60000) return;
  lastInteractionSent = Date.now();
  fetch('/api/activity', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'})
    .catch(() => { lastInteractionSent = 0; });
}
for (const type of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) {
  document.addEventListener(type, reportInteraction, {capture: true, passive: true});
}

let storeSignature='',storeRequest=null;
function loadStoredGoals() {
  // Polling, returning to the tab and navigation share one request.
  if(storeRequest)return storeRequest;
  storeRequest=(async()=>{
    const saves=countsSaves;
    const response=await fetch(`/api/goals?view=web&history=paged${clientQuery('&')}`,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw new Error('Could not load Goals. Your draft is kept.');
    const stored=await response.json(),signature=JSON.stringify(stored,(key,value)=>['checkedAt','expiresAt'].includes(key)?undefined:value),changed=signature!==storeSignature;
    storeSignature=signature;
    const visibleIds=new Set(stored.map(goal=>goal.id));
    for(const id of goalMetadata.keys())if(!visibleIds.has(id))goalMetadata.delete(id);
    for(const {id,briefs,conversation,conversationInfo,letterStates,...metadata} of stored){
      if(conversationInfo&&historyPages.get(id)?.head!==conversationInfo.head)historyPages.set(id,{...conversationInfo});
      for(const status of letterStates||[]){letterStatuses.set(status.id,status);const cached=events.find(e=>e.id===status.id);if(cached)cached.letterStatus=status;}
      const previous=briefsByGoal.get(id)||[];
      // A load that overlapped a save must not bring back the old choice.
      goalMetadata.set(id,{id,...metadata,...(saves===countsSaves?{}:{counts:goalMetadata.get(id)?.counts})});
      // Published versions are immutable. Keep older Canvases once opened.
      briefsByGoal.set(id,briefs.map(brief=>brief.html===undefined?{...previous.find(b=>b.version===brief.version),...brief}:brief));
      conversation.forEach(addEvent);
    }
    return changed;
  })().finally(()=>{storeRequest=null;});
  return storeRequest;
}
async function updateCurrentBrief(version) {
  const id=activeGoalId,section=main.querySelector('.document-section');
  if(!section)return;
  const restore=readingPane.capture();
  const brief=briefAt(id,version),isHTML=brief?.format==='html',height=section.offsetHeight;
  document.body.append(annotationAction);hideAnnotationAction();hideAnnotationPreview();pendingAnchor=null;
  // Only replace the Canvas; keep the composer, active annotation editor and drafts.
  section.style.minHeight=`${height}px`;
  activeVersion=version;
  // A diagram selection belongs to the version actually shown in its editor.
  if(imageSelection?.goalId===id)closeImageSelection();
  if(/\/v[1-9][0-9]*$/.test(currentRoute)){
    currentRoute=versionRoute(id,version);history.replaceState(null,'',currentRoute);
  }
  section.innerHTML=`<div class="section-heading document-heading"><h2>Canvas</h2>${goalView().pager(id,version)}</div><article class="surface document-card brief${isHTML?' html-brief':''}" aria-label="Canvas"><div class="brief-body markdown-body" ${isHTML?'hidden':''}>${isHTML?'':briefBody(brief.html||'',{hasGoal,goalId:id})}</div></article>`;
  imageNames.clear();
  section.querySelectorAll('img').forEach((img,index)=>{const imageId=imageIdFromSource(img.getAttribute('src'));if(imageId)imageNames.set(imageId,(img.title||img.alt||`Image ${index+1}`).slice(0,200));});
  main.querySelector('.annotation-form').dataset.version=String(version);
  renderAnnotations();
  await Promise.all([isHTML?mountHTMLBrief(id,version):Promise.resolve(),renderDiagrams(section,keepReadingPosition)]);
  if(!section.isConnected||activeGoalId!==id||activeVersion!==version)return;
  keepReadingPosition(()=>{section.style.minHeight='';});
  restore();
}
async function refreshGoals(){
  const id=activeGoalId,previousLatest=latestVersion(id);
  if(!await loadStoredGoals())return;
  if(activeGoalId&&!goalMetadata.has(activeGoalId)){navigate({refresh:false});return;}
  if(activeGoalId){
    updateNoticeForRoute();
    if(activeGoalId===id&&activeVersion===previousLatest&&latestVersion(id)>previousLatest)await (routeReady=updateCurrentBrief(latestVersion(id)));
    refreshGoalFrame();updateTimeline(activeGoalId);renderAnnotations();updateNoticeForRoute();
    if(!autonomySaves.has(activeGoalId))showAutonomy(activeGoalId);
    const heading=main.querySelector('.document-heading');
    if(heading&&!main.querySelector('.version-pager:focus-within'))heading.innerHTML=`<h2>Canvas</h2>${briefAt(activeGoalId,activeVersion)?goalView().pager(activeGoalId,activeVersion):''}`;
  }else if(currentRoute==='#/goals')renderIndex();
}

async function refreshCommentMarks() {
  const id = activeGoalId;
  if (!id) return;
  const response = await fetch(`/api/goals/${id}/comment-marks`, {cache:'no-store'});
  if (!response.ok) return;
  const updates = await response.json();
  let changed = false;
  for (const update of updates) {
    if (JSON.stringify(commentMarks.get(update.eventId)) !== JSON.stringify(update)) {
      commentMarks.set(update.eventId, update); changed = true;
    }
  }
  if (changed && activeGoalId === id) {
    updateTimeline(id);
    renderAnnotations();
  }
}

function dismissBriefNotice(){hasNewBrief.dismiss();pendingUpdateId=null;updateNotice.hidden=true;}
function briefScrollIntent(event){
  if(event.type==='keydown'&&(!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)||event.target.closest('input,textarea,select,[contenteditable="true"]')))return;
  readingPane.interrupt();dismissBriefNotice();
}
for(const type of ['wheel','touchmove','keydown'])main.addEventListener(type,briefScrollIntent,{passive:true});
main.addEventListener('pointerdown',event=>{if(event.target===main&&event.clientX>=main.getBoundingClientRect().left+main.clientWidth)briefScrollIntent(event);});
viewUpdate.addEventListener('click',()=>{
  if(!pendingUpdateId)return;
  readingPane.interrupt();dismissBriefNotice();
  const heading=main.querySelector('.document-heading');
  if(heading){scrollInReadingPane(heading,'start');heading.querySelector('h2').setAttribute('tabindex','-1');heading.querySelector('h2').focus({preventScroll:true});}
});
loadStoredGoals().then(()=>navigate({refresh:false}),error=>{
 main.innerHTML=`<div class="not-found"><h1>Could not load Goals</h1><p>${escapeHTML(error.message)}</p></div>`;
}).finally(()=>{
 let refreshing=false;
 async function refresh(){
   // A lost Web connection must not leave an old Working spinner forever.
   let expired=false;
   for(const goal of goalMetadata.values())if(goal.execution?.status==='working'&&!(Date.parse(goal.execution.expiresAt)>Date.now())){
     goal.execution={...goal.execution,status:'unknown'};expired=true;
   }
   // A hidden tab redraws on return instead: background work delays its timers.
   if(expired){storeSignature='';if(document.visibilityState==='visible'){if(activeGoalId)refreshGoalFrame();else if(currentRoute==='#/goals')renderIndex();}}
   if(document.visibilityState!=='visible'||refreshing)return;refreshing=true;
   try{await refreshGoals();await refreshCommentMarks();if(timelineRefreshPending&&activeGoalId&&!interactingWithAnnotation()){updateTimeline(activeGoalId);renderAnnotations();}}
   catch(error){announcement.textContent=error.message;}finally{refreshing=false;}
 }
 setInterval(refresh,5000);
 // Hidden tabs need the Root's count, without fetching Canvases or execution logs.
 setInterval(()=>{if(document.visibilityState!=='visible'&&!liveStatus.connected)void refreshLetterCount();},15000);
 // Controls must not wait behind loading the full conversation's execution logs.
 setInterval(()=>{if(document.visibilityState==='visible')void activityControls.refresh();},2000);
 document.addEventListener('visibilitychange',()=>{
   if(document.visibilityState==='visible'){updateTabTitle();void refresh();void activityControls.refresh();}
 });
});
