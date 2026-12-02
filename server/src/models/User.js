import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
    employeeId: { type: String, trim: true },
    contact: { type: String, trim: true },
    shift: { type: String, enum: ['morning', 'evening', 'night'] },
    attendance: [
      {
        date: { type: Date, default: Date.now },
        status: { type: String, enum: ['present', 'absent', 'leave'], default: 'present' },
      },
    ],
    isActive: { type: Boolean, default: true },
    verifyOtp: {
      type: String,
      default: '',
    },
    verifyOtpExpireAt: {
      type: Number,
      default: 0,
    },
    isAccountVerified: {
      type: Boolean,
      default: false,
    },
    resetOtp: {
      type: String,
      default: '',
    },
    resetOtpExpireAt: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

userSchema.index({ branchId: 1, isActive: 1 });
userSchema.index({ role: 1 });

const userModel = mongoose.models.User || mongoose.model('User', userSchema);

export default userModel;
