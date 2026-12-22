import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be under 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['customer', 'manager'],
        message: 'Role must be either customer or manager',
      },
      default: 'customer',
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', function preSave(next) {
  if (!this.isModified('password')) {
    next();
    return;
  }
  bcrypt.genSalt(10, (saltError, salt) => {
    if (saltError) return next(saltError);
    bcrypt.hash(this.password, salt, (hashError, hashedPassword) => {
      if (hashError) return next(hashError);
      this.password = hashedPassword;
      next();
    });
  });
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword, callback) {
  bcrypt.compare(candidatePassword, this.password, callback);
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
