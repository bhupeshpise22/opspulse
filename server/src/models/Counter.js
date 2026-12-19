import mongoose from 'mongoose';

// Atomic sequence counter used to generate readable IDs like INC-001, INC-002.
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

export async function getNextSequence(name) {
  const counter = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return counter.seq;
}

export async function resetCounter(name, value = 0) {
  await Counter.findByIdAndUpdate(name, { seq: value }, { upsert: true });
}
