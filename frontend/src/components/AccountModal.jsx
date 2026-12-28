import { useCallback, useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartHandshake,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import Modal from './Modal';
import {
  changeUserPassword,
  deletePoll,
  extractErrorMessage,
  fetchMyPolls,
  updatePollStatus,
  updateUserProfile,
} from '../services/api';
import {
  formatCurrency,
  formatRelativeTime,
  stripHtmlTags,
} from '../utils/formatters';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AccountModal({
  isOpen,
  onClose,
  currentUser,
  onUserUpdated,
  onLogout,
  onShowToast,
  onStatsChanged,
  onNavigateToPolls,
}) {
  const nameId = useId();
  const emailId = useId();
  const profileCurPwId = useId();
  const oldPwId = useId();
  const newPwId = useId();
  const confirmPwId = useId();

  const [section, setSection] = useState('profile');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [profileCurrentPassword, setProfileCurrentPassword] = useState('');
  const [showProfilePw, setShowProfilePw] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [myPolls, setMyPolls] = useState([]);
  const [loadingPolls, setLoadingPolls] = useState(false);
  const [pollsError, setPollsError] = useState('');
  const [confirmDeletePoll, setConfirmDeletePoll] = useState(null);
  const [busyPollId, setBusyPollId] = useState(null);

  const isAdmin = currentUser?.role === 'admin';
  const emailChanged =
    Boolean(currentUser?.email) &&
    stripHtmlTags(email).toLowerCase() !== currentUser.email.toLowerCase();

  const loadMyPolls = useCallback(async (signal) => {
    setLoadingPolls(true);
    setPollsError('');
    try {
      const data = await fetchMyPolls({ per_page: 50 }, signal);
      if (!signal?.aborted) {
        setMyPolls(Array.isArray(data?.items) ? data.items : []);
      }
    } catch (error) {
      if (!signal?.aborted && error.code !== 'ERR_CANCELED') {
        setPollsError(extractErrorMessage(error));
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingPolls(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    setName(currentUser.name || '');
    setEmail(currentUser.email || '');
    setProfileCurrentPassword('');
    setShowProfilePw(false);
    setProfileError('');
    setCurrentPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setShowPw(false);
    setPasswordError('');
    setConfirmDeletePoll(null);
  }, [isOpen, currentUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen || !currentUser) return undefined;
    const controller = new AbortController();
    loadMyPolls(controller.signal);
    return () => controller.abort();
  }, [isOpen, currentUser?.id, loadMyPolls]);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (isSavingProfile || !currentUser) return;

    const cleanName = stripHtmlTags(name);
    const cleanEmail = stripHtmlTags(email).toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setProfileError('Ad Soyad 2 ile 80 karakter arasında olmalıdır.');
      return;
    }
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setProfileError('Geçerli bir e-posta adresi giriniz.');
      return;
    }
    if (
      cleanEmail !== currentUser.email.toLowerCase() &&
      !profileCurrentPassword.trim()
    ) {
      setProfileError(
        'E-posta adresinizi değiştirmek için mevcut şifrenizi girmelisiniz.',
      );
      return;
    }

    setIsSavingProfile(true);
    setProfileError('');

    try {
      const payload = {
        name: cleanName,
        email: cleanEmail,
      };
      if (cleanEmail !== currentUser.email.toLowerCase()) {
        payload.current_password = profileCurrentPassword;
      }
      const response = await updateUserProfile(payload);
      setProfileCurrentPassword('');
      onUserUpdated?.(response?.user);
      onShowToast?.(
        response?.message || 'Hesap bilgileriniz güncellendi.',
        'success',
        'Hesabım',
      );
    } catch (error) {
      setProfileError(extractErrorMessage(error));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePassword = async (event) => {
    event.preventDefault();
    if (isSavingPassword) return;

    if (!currentPassword.trim()) {
      setPasswordError('Mevcut şifrenizi girmelisiniz.');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/\p{Lu}/u.test(newPassword) ||
      !/\p{Ll}/u.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setPasswordError(
        'Yeni şifre en az 8 karakter olmalı; en az 1 büyük harf, 1 küçük harf ve 1 rakam içermelidir.',
      );
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setPasswordError('Yeni şifre ve tekrarı eşleşmiyor.');
      return;
    }

    setIsSavingPassword(true);
    setPasswordError('');

    try {
      const response = await changeUserPassword({
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirm: newPasswordConfirm,
      });
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirm('');
      onUserUpdated?.(response?.user);
      onShowToast?.(
        response?.message || 'Şifreniz başarıyla güncellendi.',
        'success',
        'Şifre Güncellendi',
      );
    } catch (error) {
      setPasswordError(extractErrorMessage(error));
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleCompleteMyPoll = async (poll) => {
    if (busyPollId !== null) return;
    setBusyPollId(poll.id);
    try {
      const response = await updatePollStatus(poll.id, 'tamamlandi');
      const updated = response?.poll;
      setMyPolls((prev) =>
        prev.map((item) => (item.id === poll.id && updated ? updated : item)),
      );
      onStatsChanged?.();
      onShowToast?.(
        response?.message || 'İlan tamamlandı olarak işaretlendi.',
        'success',
        'Tedavi Tamamlandı',
      );
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'İşlem başarısız');
    } finally {
      setBusyPollId(null);
    }
  };

  const handleDeleteMyPoll = async () => {
    if (!confirmDeletePoll || busyPollId !== null) return;
    setBusyPollId(confirmDeletePoll.id);
    try {
      const response = await deletePoll(confirmDeletePoll.id);
      setMyPolls((prev) =>
        prev.filter((item) => item.id !== confirmDeletePoll.id),
      );
      setConfirmDeletePoll(null);
      onStatsChanged?.();
      onShowToast?.(
        response?.message || 'İlanınız kalıcı olarak silindi.',
        'success',
        'İlan Silindi',
      );
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'Silinemedi');
    } finally {
      setBusyPollId(null);
    }
  };

  if (!currentUser) return null;

  const footer = (
    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={() => {
          onClose?.();
          onLogout?.();
        }}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2 text-sm font-semibold text-[#DC2626] transition-colors hover:bg-red-100"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>Çıkış Yap</span>
      </button>

      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
      >
        Kapat
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Hesabım"
      subtitle={`${currentUser.name} · ${currentUser.email} (${isAdmin ? 'Yönetici' : 'Gönüllü'})`}
      icon={isAdmin ? ShieldCheck : User}
      iconClassName={
        isAdmin
          ? 'bg-[#FFFBEB] text-[#D97706] border-amber-200'
          : 'bg-[#F0FDF4] text-[#15803D] border-green-200'
      }
      size="xl"
      disableClose={isSavingProfile || isSavingPassword || busyPollId !== null}
      footer={footer}
    >
      <div className="space-y-5">
        {/* Alt Sekmeler */}
        <div
          role="tablist"
          aria-label="Hesabım bölümleri"
          className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'profile'}
            onClick={() => setSection('profile')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
              section === 'profile'
                ? 'bg-white text-[#15803D] shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Profil</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'password'}
            onClick={() => setSection('password')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
              section === 'password'
                ? 'bg-white text-[#15803D] shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Şifre Değiştir</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'polls'}
            onClick={() => setSection('polls')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
              section === 'polls'
                ? 'bg-white text-[#15803D] shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>İlanlarım ({myPolls.length})</span>
          </button>
        </div>

        {/* 1) Profil Bölümü */}
        {section === 'profile' && (
          <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
            {profileError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-3 text-xs font-semibold text-[#DC2626] sm:text-sm"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{profileError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor={nameId}
                className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
              >
                Ad Soyad
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={nameId}
                  type="text"
                  maxLength={80}
                  value={name}
                  disabled={isSavingProfile}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (profileError) setProfileError('');
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={emailId}
                className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
              >
                E-posta Adresi
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={emailId}
                  type="email"
                  maxLength={120}
                  value={email}
                  disabled={isSavingProfile}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (profileError) setProfileError('');
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                />
              </div>
            </div>

            {emailChanged && (
              <div className="rounded-xl border border-amber-200 bg-[#FFFBEB] p-3.5">
                <label
                  htmlFor={profileCurPwId}
                  className="mb-1.5 block text-xs font-bold text-[#92400E] sm:text-sm"
                >
                  E-posta Değişikliği İçin Mevcut Şifreniz *
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id={profileCurPwId}
                    type={showProfilePw ? 'text' : 'password'}
                    maxLength={128}
                    value={profileCurrentPassword}
                    disabled={isSavingProfile}
                    onChange={(e) => {
                      setProfileCurrentPassword(e.target.value);
                      if (profileError) setProfileError('');
                    }}
                    placeholder="Mevcut şifrenizi girin"
                    className="min-h-[44px] w-full rounded-xl border border-amber-300 bg-white pl-10 pr-12 text-sm text-slate-900 focus:border-[#D97706] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowProfilePw((p) => !p)}
                    aria-label={showProfilePw ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    className="absolute right-0 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center text-slate-400 hover:text-slate-700"
                  >
                    {showProfilePw ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] disabled:opacity-60"
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Kaydediliyor...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Bilgileri Güncelle</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* 2) Şifre Değiştirme Bölümü */}
        {section === 'password' && (
          <form onSubmit={handleSavePassword} noValidate className="space-y-4">
            {passwordError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-3 text-xs font-semibold text-[#DC2626] sm:text-sm"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{passwordError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor={oldPwId}
                className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
              >
                Mevcut Şifre *
              </label>
              <input
                id={oldPwId}
                type={showPw ? 'text' : 'password'}
                maxLength={128}
                value={currentPassword}
                disabled={isSavingPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                placeholder="Mevcut şifrenizi girin"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor={newPwId}
                className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
              >
                Yeni Şifre *
              </label>
              <input
                id={newPwId}
                type={showPw ? 'text' : 'password'}
                maxLength={128}
                value={newPassword}
                disabled={isSavingPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                placeholder="En az 8 karakter, 1 büyük, 1 küçük harf ve 1 rakam"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor={confirmPwId}
                className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
              >
                Yeni Şifre Tekrar *
              </label>
              <input
                id={confirmPwId}
                type={showPw ? 'text' : 'password'}
                maxLength={128}
                value={newPasswordConfirm}
                disabled={isSavingPassword}
                onChange={(e) => {
                  setNewPasswordConfirm(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                placeholder="Yeni şifrenizi tekrar girin"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowPw((p) => !p)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                {showPw ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{showPw ? 'Şifreleri Gizle' : 'Şifreleri Göster'}</span>
              </button>

              <button
                type="submit"
                disabled={isSavingPassword}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] disabled:opacity-60"
              >
                {isSavingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Değiştiriliyor...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>Şifreyi Değiştir</span>
                  </>
                )}
              </button>
            </div>

            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              Güvenliğiniz için şifrenizi değiştirdiğinizde diğer cihazlardaki tüm
              eski oturum anahtarları otomatik olarak geçersiz kılınır.
            </p>
          </form>
        )}

        {/* 3) İlanlarım Bölümü */}
        {section === 'polls' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-600">
                Oluşturduğunuz tedavi destek ilanlarını buradan yönetebilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => loadMyPolls()}
                disabled={loadingPolls}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingPolls ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Yenile</span>
              </button>
            </div>

            {loadingPolls ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-[#15803D]" aria-hidden="true" />
                <span>İlanlarınız yükleniyor...</span>
              </div>
            ) : pollsError ? (
              <div className="rounded-xl border border-red-200 bg-[#FEF2F2] p-4 text-xs font-semibold text-[#DC2626]">
                {pollsError}
              </div>
            ) : myPolls.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                <p className="text-sm font-bold text-slate-800">
                  Henüz oluşturduğunuz bir tedavi ilanı bulunmuyor
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Tedavi Destek sekmesinden yeni bir ilan açtığınızda burada
                  listelenir.
                </p>
                {onNavigateToPolls && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onNavigateToPolls();
                    }}
                    className="mt-3 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534]"
                  >
                    <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                    <span>Tedavi İlanlarına Git</span>
                  </button>
                )}
              </div>
            ) : (
              <ul className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {myPolls.map((poll) => {
                  const isCompleted = poll.status === 'tamamlandi';
                  const isBusy = busyPollId === poll.id;
                  const isConfirmingDelete = confirmDeletePoll?.id === poll.id;

                  return (
                    <li
                      key={poll.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                isCompleted
                                  ? 'bg-[#F0FDF4] text-[#15803D]'
                                  : 'bg-[#FEF2F2] text-[#DC2626]'
                              }`}
                            >
                              {isCompleted ? 'Tedavi Tamamlandı' : 'Aktif'}
                            </span>
                            {poll.clinic_verified && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-[#087E8B]">
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Klinik Teyitli</span>
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-bold text-slate-900">
                            {poll.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" aria-hidden="true" />
                              {poll.city} / {poll.district}
                            </span>
                            <span>·</span>
                            <span>
                              {formatCurrency(poll.pledged_amount)} /{' '}
                              {formatCurrency(poll.estimated_cost)}
                            </span>
                            <span>·</span>
                            <span>{formatRelativeTime(poll.created_at, 'Yeni')}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!isCompleted && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCompleteMyPoll(poll)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-green-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-green-100 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Tamamlandı Yap</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setConfirmDeletePoll(
                                isConfirmingDelete ? null : poll,
                              )
                            }
                            aria-label={`${poll.title} ilanını sil`}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-red-200 bg-[#FEF2F2] text-[#DC2626] hover:bg-red-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {isConfirmingDelete && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-[#FEF2F2] px-3 py-2 text-xs">
                          <span className="font-semibold text-[#DC2626]">
                            Bu ilanı kalıcı olarak silmek istediğinize emin misiniz?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeletePoll(null)}
                              className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-700"
                            >
                              Vazgeç
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={handleDeleteMyPoll}
                              className="min-h-[36px] rounded-lg bg-[#DC2626] px-3 font-bold text-white"
                            >
                              {isBusy ? 'Siliniyor...' : 'Evet, Sil'}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
