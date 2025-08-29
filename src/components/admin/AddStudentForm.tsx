import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { doc, setDoc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';

const studentSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  sapId: z.string().min(1, 'SAP ID is required'),
  class: z.string().min(1, 'Class is required'),
});

type StudentFormData = z.infer<typeof studentSchema>;

interface AddStudentFormProps {
  onClose: () => void;
}

const AddStudentForm: React.FC<AddStudentFormProps> = ({ onClose }) => {
  const { register, handleSubmit, formState: { errors }, setError } = useForm<StudentFormData>({
    resolver: zodResolver(studentSchema),
  });

  const showErrorPopup = (message: string) => {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
    errorDiv.innerHTML = `
      <div class="bg-white p-6 rounded-lg shadow-xl max-w-md w-full mx-4">
        <h3 class="text-lg font-semibold text-red-600 mb-2">Error</h3>
        <p class="text-gray-700 mb-4">${message}</p>
        <button class="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition-colors">
          Close
        </button>
      </div>
    `;

    document.body.appendChild(errorDiv);
    const closeButton = errorDiv.querySelector('button');
    closeButton?.addEventListener('click', () => {
      document.body.removeChild(errorDiv);
    });
  };

  const onSubmit = async (data: StudentFormData) => {
    try {
      // Check if student already exists with the same SAP ID
      const studentQuery = query(
        collection(db, 'students'),
        where('sapId', '==', data.sapId)
      );
      const studentSnapshot = await getDocs(studentQuery);

      if (!studentSnapshot.empty) {
        showErrorPopup('A student with this SAP ID already exists.');
        return;
      }

      // Check if email is already in use
      const emailQuery = query(
        collection(db, 'students'),
        where('email', '==', data.email)
      );
      const emailQuerySnapshot = await getDocs(emailQuery);

      if (!emailQuerySnapshot.empty) {
        showErrorPopup('This email is already registered.');
        return;
      }

      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        data.email,
        data.password
      );

      // Create student document in Firestore
      const studentDocRef = doc(db, 'students', data.sapId);
      await setDoc(studentDocRef, {
        name: data.name,
        email: data.email,
        sapId: data.sapId,
        class: data.class,
        role: 'student',
        uid: userCredential.user.uid,
        createdAt: new Date(),
      });

      onClose();
    } catch (error: any) {
      console.error('Error adding student:', error);
      
      if (error.code === 'auth/email-already-in-use') {
        showErrorPopup('This email is already registered in authentication.');
      } else {
        showErrorPopup('Failed to add student. Please try again.');
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-white rounded-lg p-8 max-w-md w-full">
        <h2 className="text-2xl font-bold mb-6">Add New Student</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Name</label>
            <input
              type="text"
              {...register('name')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">SAP ID</label>
            <input
              type="text"
              {...register('sapId')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
            {errors.sapId && (
              <p className="mt-1 text-sm text-red-600">{errors.sapId.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              {...register('email')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input
              type="password"
              {...register('password')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Class</label>
            <select
              {...register('class')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            >
              <option value="">Select Class</option>
              <option value="Class A">Class A</option>
              <option value="Class B">Class B</option>
              <option value="Class C">Class C</option>
            </select>
            {errors.class && (
              <p className="mt-1 text-sm text-red-600">{errors.class.message}</p>
            )}
          </div>

          <div className="flex justify-end space-x-4 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Add Student
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddStudentForm;