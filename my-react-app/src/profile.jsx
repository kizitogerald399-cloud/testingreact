import { useEffect, useRef, useState } from 'react';
import api from './api';

const maxAvatarSize = 4 * 1024 * 1024;

function getInitials(user) {
  const firstName = user?.firstName ?? user?.first_name ?? '';
  const lastName = user?.lastName ?? user?.last_name ?? '';
  return `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || 'U';
}

function normalizeUser(user) {
  return {
    ...user,
    firstName: user.firstName ?? user.first_name ?? '',
    lastName: user.lastName ?? user.last_name ?? '',
    avatar_url: user.avatar_url ?? null,
  };
}

function ProfileAvatar({ src, initials }) {
  const [loadFailed, setLoadFailed] = useState(false);

  if (src && !loadFailed) {
    return (
      <img
        className="h-full w-full object-cover"
        src={src}
        alt="Profile photo"
        onError={() => setLoadFailed(true)}
      />
    );
  }

  return initials;
}

export default function ProfilePage({ user, onUserUpdate, onUnauthorized }) {
  const [firstName, setFirstName] = useState(user.firstName || '');
  const [lastName, setLastName] = useState(user.lastName || '');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const imageUrl = previewUrl || user.avatar_url;

  const updateSelectedFile = (file) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = file ? URL.createObjectURL(file) : '';
    setPreviewUrl(previewUrlRef.current);
    setSelectedFile(file);
  };

  const handleFileChange = (event) => {
    setError('');
    setSuccess('');
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      updateSelectedFile(null);
      setError('Choose an image file.');
      event.target.value = '';
      return;
    }
    if (file.size > maxAvatarSize) {
      updateSelectedFile(null);
      setError('Avatar must be 4 MB or smaller.');
      event.target.value = '';
      return;
    }
    updateSelectedFile(file);
  };

  const handleRequestError = (requestError, fallbackMessage) => {
    if (requestError.response?.status === 401) {
      onUnauthorized();
      return;
    }
    setError(requestError.response?.data?.message || fallbackMessage);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!firstName.trim() || !lastName.trim()) {
      setError('First and last names are required.');
      return;
    }

    setIsSaving(true);
    try {
      const { data } = await api.put('/api/profile', {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      const updatedUser = normalizeUser(data.user);
      setFirstName(updatedUser.firstName);
      setLastName(updatedUser.lastName);
      onUserUpdate(updatedUser);
      setSuccess('Profile details saved.');
    } catch (requestError) {
      handleRequestError(requestError, 'Unable to save profile details.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpload = async () => {
    setError('');
    setSuccess('');
    if (!selectedFile) {
      setError('Choose an image to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', selectedFile);
    setIsUploading(true);
    try {
      const { data } = await api.post('/api/profile/avatar', formData);
      onUserUpdate(normalizeUser(data.user));
      updateSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSuccess('Profile photo updated.');
    } catch (requestError) {
      handleRequestError(requestError, 'Unable to upload profile photo.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async () => {
    setError('');
    setSuccess('');
    setIsRemoving(true);
    try {
      const { data } = await api.delete('/api/profile/avatar');
      onUserUpdate(normalizeUser(data.user));
      updateSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSuccess('Profile photo removed.');
    } catch (requestError) {
      handleRequestError(requestError, 'Unable to remove profile photo.');
    } finally {
      setIsRemoving(false);
    }
  };

  const isBusy = isSaving || isUploading || isRemoving;

  return (
    <main className="min-h-screen bg-[#f1f4f9] px-5 py-8 sm:px-10 max-[640px]:pt-[76px]">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="mb-6 text-3xl font-bold text-[#243247]">Your profile</h1>
        {success && (
          <p role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-800">
            {success}
          </p>
        )}
        {error && (
          <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
            {error}
          </p>
        )}

        <section className="mb-6 rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="mb-5 text-xl font-semibold text-[#243247]">Profile photo</h2>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="grid h-32 w-32 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eff4ff] text-3xl font-bold text-[#285fe8]">
              <ProfileAvatar key={imageUrl || 'no-avatar'} src={imageUrl} initials={getInitials(user)} />
            </div>
            <div className="min-w-0">
              <label htmlFor="avatar" className="mb-2 block font-medium text-[#243247]">
                Choose an image
              </label>
              <input
                ref={fileInputRef}
                id="avatar"
                type="file"
                accept="image/*"
                disabled={isBusy}
                onChange={handleFileChange}
                className="block w-full max-w-full text-sm text-[#4b5b73] file:mr-4 file:rounded-md file:border-0 file:bg-[#eff4ff] file:px-4 file:py-2 file:font-medium file:text-[#285fe8] hover:file:bg-blue-100 disabled:opacity-50"
              />
              <p className="mt-2 text-sm text-[#718096]">Images up to 4 MB.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={!selectedFile || isBusy}
                  className="rounded-md bg-blue-900 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUploading ? 'Uploading...' : user.avatar_url ? 'Replace photo' : 'Upload photo'}
                </button>
                {user.avatar_url && (
                  <button
                    type="button"
                    onClick={handleRemove}
                    disabled={isBusy}
                    className="rounded-md border border-[#cbd5e1] px-4 py-2.5 font-semibold text-[#4b5b73] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRemoving ? 'Removing...' : 'Remove photo'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <form onSubmit={handleSave} className="rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="mb-5 text-xl font-semibold text-[#243247]">Profile details</h2>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <label className="block font-medium text-[#4b5b73]">
              First name
              <input
                type="text"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
                disabled={isBusy}
                className="mt-2 w-full rounded-md border border-[#cbd5e1] px-3 py-2.5 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
            </label>
            <label className="block font-medium text-[#4b5b73]">
              Last name
              <input
                type="text"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
                disabled={isBusy}
                className="mt-2 w-full rounded-md border border-[#cbd5e1] px-3 py-2.5 text-[#243247] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
            </label>
          </div>
          <label className="block font-medium text-[#4b5b73]">
            Email
            <input
              type="email"
              value={user.email}
              disabled
              readOnly
              className="mt-2 w-full rounded-md border border-[#cbd5e1] bg-slate-50 px-3 py-2.5 text-[#718096]"
            />
          </label>
          <button
            type="submit"
            disabled={isBusy}
            className="mt-6 rounded-md bg-blue-900 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </div>
    </main>
  );
}