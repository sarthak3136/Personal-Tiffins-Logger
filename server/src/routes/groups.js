import { Router } from 'express';
import mongoose from 'mongoose';
import { buildCells, defaultCount, monthDays, parseISODate } from '../dates.js';
import { asyncHandler, requireAuth } from '../middleware.js';
import { Entry, Group, publicUser, User } from '../models.js';

const router = Router();
router.use(requireAuth);

const MAX_COUNT = 9;

function cleanName(value, max) {
  const name = String(value || '').trim().replace(/\s+/g, ' ');
  if (!name || name.length > max) return '';
  return name;
}

async function loadMemberGroup(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: 'Group not found.' });
    return null;
  }

  const group = await Group.findById(req.params.id);
  if (!group) {
    res.status(404).json({ error: 'Group not found.' });
    return null;
  }

  const isMember = group.members.some((id) => id.equals(req.user._id));
  if (!isMember) {
    res.status(403).json({ error: 'You are not in this group.' });
    return null;
  }

  return group;
}

function monthQuery(req) {
  const now = new Date();
  const year = Number(req.query.year || now.getFullYear());
  const month = Number(req.query.month || now.getMonth() + 1);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  return { year, month };
}

async function yourMonthTotal(groupId, userId, year, month) {
  const days = monthDays(year, month);
  const entries = await Entry.find({
    group: groupId,
    user: userId,
    date: { $gte: days[0].date, $lte: days[days.length - 1].date },
  });
  const cells = buildCells(days, entries, [userId.toString()]);
  return Object.values(cells[userId.toString()]).reduce((sum, cell) => sum + cell.count, 0);
}

router.get('/', asyncHandler(async (req, res) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const groups = await Group.find({ members: req.user._id })
    .populate('members', 'name email picture')
    .sort({ name: 1 });

  const cards = await Promise.all(groups.map(async (group) => ({
    id: group._id.toString(),
    name: group.name,
    createdBy: group.createdBy.toString(),
    members: group.members.map(publicUser),
    yourMonthTotal: await yourMonthTotal(group._id, req.user._id, year, month),
  })));

  res.json({ groups: cards, year, month });
}));

router.post('/', asyncHandler(async (req, res) => {
  const name = cleanName(req.body?.name, 60);
  if (!name) {
    res.status(400).json({ error: 'Give the group a name up to 60 characters.' });
    return;
  }

  const group = await Group.create({
    name,
    createdBy: req.user._id,
    members: [req.user._id],
  });

  res.status(201).json({
    group: {
      id: group._id.toString(),
      name: group.name,
      createdBy: group.createdBy.toString(),
    },
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;

  const query = monthQuery(req);
  if (!query) {
    res.status(400).json({ error: 'Pick a real month.' });
    return;
  }

  const days = monthDays(query.year, query.month);
  const users = await User.find({ _id: { $in: group.members } });
  const byId = new Map(users.map((user) => [user._id.toString(), user]));
  const me = req.user._id.toString();
  const memberIds = group.members
    .map((id) => id.toString())
    .filter((id) => byId.has(id))
    .sort((a, b) => {
      if (a === me) return -1;
      if (b === me) return 1;
      return byId.get(a).name.localeCompare(byId.get(b).name);
    });

  const entries = await Entry.find({
    group: group._id,
    date: { $gte: days[0].date, $lte: days[days.length - 1].date },
  });

  res.json({
    group: {
      id: group._id.toString(),
      name: group.name,
      createdBy: group.createdBy.toString(),
      members: memberIds.map((id) => publicUser(byId.get(id))),
    },
    year: query.year,
    month: query.month,
    days,
    cells: buildCells(days, entries, memberIds),
  });
}));

router.post('/:id/members', asyncHandler(async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;

  const name = cleanName(req.body?.name, 80);
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!name) {
    res.status(400).json({ error: 'Enter the person’s name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email.' });
    return;
  }

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ email, name });
  } else if (!user.googleId && user.name !== name) {
    user.name = name;
    await user.save();
  }

  if (group.members.some((id) => id.equals(user._id))) {
    res.status(400).json({ error: 'That person is already in this group.' });
    return;
  }

  group.members.push(user._id);
  await group.save();
  res.status(201).json({ member: publicUser(user) });
}));

router.delete('/:id/members/:userId', asyncHandler(async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;

  const targetId = req.params.userId === 'me' ? req.user._id.toString() : req.params.userId;
  if (!mongoose.isValidObjectId(targetId)) {
    res.status(404).json({ error: 'That person is not in this group.' });
    return;
  }

  const isCreator = group.createdBy.equals(req.user._id);
  const removingSelf = req.user._id.equals(targetId);

  if (group.createdBy.equals(targetId)) {
    res.status(400).json({ error: 'The person who started the group stays until the group is deleted.' });
    return;
  }
  if (!removingSelf && !isCreator) {
    res.status(403).json({ error: 'Only the person who started the group can remove someone.' });
    return;
  }
  if (!group.members.some((id) => id.equals(targetId))) {
    res.status(404).json({ error: 'That person is not in this group.' });
    return;
  }

  group.members.pull(targetId);
  await group.save();
  await Entry.deleteMany({ group: group._id, user: targetId });
  res.json({ ok: true });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;
  if (!group.createdBy.equals(req.user._id)) {
    res.status(403).json({ error: 'Only the person who started the group can delete it.' });
    return;
  }

  await Entry.deleteMany({ group: group._id });
  await group.deleteOne();
  res.json({ ok: true });
}));

router.put('/:id/entries', asyncHandler(async (req, res) => {
  const group = await loadMemberGroup(req, res);
  if (!group) return;

  const userId = String(req.body?.userId || '');
  const date = String(req.body?.date || '');
  const count = req.body?.count;

  if (!mongoose.isValidObjectId(userId) || !group.members.some((id) => id.equals(userId))) {
    res.status(400).json({ error: 'That person is not in this group.' });
    return;
  }
  if (!group.createdBy.equals(req.user._id) && !req.user._id.equals(userId)) {
    res.status(403).json({ error: 'You can only change your own tiffins.' });
    return;
  }
  if (!parseISODate(date)) {
    res.status(400).json({ error: 'Pick a real day.' });
    return;
  }
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > MAX_COUNT) {
    res.status(400).json({ error: `Enter a whole number from 0 to ${MAX_COUNT}.` });
    return;
  }

  const assumed = defaultCount(date);
  if (count === assumed) {
    await Entry.deleteOne({ group: group._id, user: userId, date });
    res.json({ cell: { count: assumed, explicit: false } });
    return;
  }

  await Entry.findOneAndUpdate(
    { group: group._id, user: userId, date },
    { count },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.json({ cell: { count, explicit: true } });
}));

export default router;
