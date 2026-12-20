import LibraryBackdrop from '../../components/LibraryBackdrop.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FaArrowLeft, FaCircleInfo, FaCreditCard, FaFloppyDisk, FaLock } from 'react-icons/fa6';
import { Link, useNavigate } from 'react-router-dom';
import useStoreCart from '../../hooks/useStoreCart';
import { beginLogin, getAuthenticatedUser } from '../../lib/auth';
import { formatStorePrice, storeApi } from '../../lib/storeApi';
import { submitStoreCheckout } from '../../lib/storeCheckout.js';
import { AdminPendingState, AdminUnavailableState } from '../../components/admin/AdminUi.jsx';

const emptyProfile = {
    email: '',
    address: {
        fullName: '',
        company: '',
        addressLine1: '',
        addressLine2: '',
        postalCode: '',
        city: '',
        region: '',
        countryCode: 'DE',
        vatId: ''
    }
};

export default function StoreCheckout() {
    const user = getAuthenticatedUser();
    const navigate = useNavigate();
    const cart = useStoreCart();
    const [state, setState] = useState({ loading: true, config: null, products: [], error: '' });
    const [profile, setProfile] = useState(emptyProfile);
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [digitalContentConsent, setDigitalContentConsent] = useState(false);
    const [selectedMethodId, setSelectedMethodId] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [needsReview, setNeedsReview] = useState(false);
    const [retry, setRetry] = useState(0);
    const orderCommand = useRef(null);

    useEffect(() => {
        let active = true;
        setState(current => ({ ...current, loading: true, error: '' }));
        const requests = [storeApi.config(), storeApi.products()];
        if (user) requests.push(storeApi.billingProfile());
        Promise.all(requests)
            .then(([config, products, billing]) => {
                if (!active) return;
                if (billing?.address)
                    setProfile({
                        email: billing.email || '',
                        address: { ...emptyProfile.address, ...billing.address }
                    });
                setSelectedMethodId((current) => current || config.paymentMethods?.[0]?.id || '');
                setState({ loading: false, config, products: products.products ?? [], error: '' });
            })
            .catch((error) => active && setState((current) => ({ ...current, loading: false, error: error.message })));
        return () => {
            active = false;
        };
    }, [user?.playerId, retry]);

    const lines = useMemo(
        () =>
            cart.items
                .map((item) => ({ ...item, product: state.products.find((product) => product.id === item.productId) }))
                .filter((item) => item.product),
        [cart.items, state.products]
    );
    const total = lines.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);

    const updateAddress = (field, value) =>
        setProfile((current) => ({ ...current, address: { ...current.address, [field]: value } }));
    const saveProfile = async () => {
        setSaving(true);
        setMessage('');
        try {
            await storeApi.updateBillingProfile(profile);
            setMessage('Rechnungsprofil gespeichert.');
            return true;
        } catch (error) {
            setMessage(error.message);
            return false;
        } finally {
            setSaving(false);
        }
    };
    const submit = async (event) => {
        event.preventDefault();
        if (!user) return beginLogin('/store/checkout');
        if (!state.config?.checkoutEnabled || saving || needsReview) return;
        setSaving(true);
        setMessage('');
        try {
            const body = {
                recipientUserId: null,
                products: cart.items,
                termsAccepted,
                digitalContentConsent
            };
            const fingerprint = JSON.stringify(body);
            if (orderCommand.current?.fingerprint !== fingerprint) orderCommand.current = { fingerprint, key: crypto.randomUUID() };
            const paymentMethod = state.config.paymentMethods?.find((method) => method.id === selectedMethodId);
            const order = await submitStoreCheckout({ profile, order: { ...body, idempotencyKey: orderCommand.current.key }, paymentMethod });
            cart.clear();
            navigate('/store/account', { state: { orderCreated: order.id } });
        } catch (error) {
            if (error.name !== 'AbortError') {
                setMessage(`${error.message} Bestell- und Zahlungszustand zuerst unter „Deine Käufe“ prüfen. Keine automatische Wiederholung.`);
                setNeedsReview(true);
            }
        } finally {
            setSaving(false);
        }
    };

    if (state.loading || state.error) {
        return (
            <main className="library-detail min-h-screen px-4 pb-24 pt-36 text-white">
                <LibraryBackdrop />
                <div className="mx-auto max-w-4xl">
                    <h1 className="mb-6 font-display text-3xl font-bold">Checkout</h1>
                    {state.error ? (
                        <AdminUnavailableState text={state.error} onRetry={() => setRetry((value) => value + 1)} />
                    ) : (
                        <AdminPendingState title="Katalog und Rechnungsdaten werden geladen" />
                    )}
                </div>
            </main>
        );
    }

    return (
        <main className="library-detail min-h-screen px-4 pb-24 pt-32 text-white sm:px-6 sm:pt-36">
            <LibraryBackdrop />
            <div className="mx-auto max-w-6xl">
                <Link
                    className="inline-flex items-center gap-2 text-sm text-zinc-200 transition hover:text-orange-300"
                    to="/store"
                >
                    <FaArrowLeft /> Zurück zum Shop
                </Link>
                <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
                    <form className="forum-panel rounded-[30px] p-4 sm:p-9" onSubmit={submit}>
                        <p className="eyebrow">CHECKOUT</p>
                        <h1 className="mt-3 font-display text-3xl font-bold tracking-[-.045em] sm:text-4xl">Rechnungsdaten</h1>
                        <p className="mt-4 text-sm leading-7 text-zinc-500">
                            Diese Daten werden ausschließlich für Bestellabwicklung, Rechnung und steuerliche Nachweise
                            im Store-Service gespeichert.
                        </p>

                        {!user && (
                            <div className="mt-6 rounded-2xl border border-orange-500/15 bg-orange-500/[.06] p-5 text-sm text-zinc-300">
                                Melde dich zuerst mit deinem Minecraft-Account an.
                                <button
                                    type="button"
                                    className="forum-button-primary mt-4"
                                    onClick={() => beginLogin('/store/checkout')}
                                >
                                    Mit Minecraft anmelden
                                </button>
                            </div>
                        )}
                        {state.error && (
                            <p className="mt-6 rounded-2xl border border-red-500/20 bg-red-500/[.06] p-4 text-sm text-red-200">
                                {state.error}
                            </p>
                        )}

                        <div className="mt-7 grid gap-5 sm:grid-cols-2">
                            <Field
                                label="Vollständiger Name"
                                value={profile.address.fullName}
                                onChange={(value) => updateAddress('fullName', value)}
                                required
                            />
                            <Field
                                label="Rechnungs-E-Mail"
                                type="email"
                                value={profile.email}
                                onChange={(value) => setProfile((current) => ({ ...current, email: value }))}
                                required
                            />
                            <Field
                                label="Firma (optional)"
                                value={profile.address.company}
                                onChange={(value) => updateAddress('company', value)}
                            />
                            <Field
                                label="USt-IdNr. (optional)"
                                value={profile.address.vatId}
                                onChange={(value) => updateAddress('vatId', value)}
                            />
                            <div className="sm:col-span-2">
                                <Field
                                    label="Straße und Hausnummer"
                                    value={profile.address.addressLine1}
                                    onChange={(value) => updateAddress('addressLine1', value)}
                                    required
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <Field
                                    label="Adresszusatz (optional)"
                                    value={profile.address.addressLine2}
                                    onChange={(value) => updateAddress('addressLine2', value)}
                                />
                            </div>
                            <Field
                                label="Postleitzahl"
                                value={profile.address.postalCode}
                                onChange={(value) => updateAddress('postalCode', value)}
                                required
                            />
                            <Field
                                label="Ort"
                                value={profile.address.city}
                                onChange={(value) => updateAddress('city', value)}
                                required
                            />
                            <Field
                                label="Bundesland/Region (optional)"
                                value={profile.address.region}
                                onChange={(value) => updateAddress('region', value)}
                            />
                            <label className="forum-label">
                                Land
                                <select
                                    className="forum-input"
                                    value={profile.address.countryCode}
                                    onChange={(event) => updateAddress('countryCode', event.target.value)}
                                >
                                    <option value="DE">Deutschland</option>
                                    <option value="AT">Österreich</option>
                                    <option value="CH">Schweiz</option>
                                    <option value="NL">Niederlande</option>
                                    <option value="BE">Belgien</option>
                                    <option value="FR">Frankreich</option>
                                    <option value="PL">Polen</option>
                                    <option value="GB">Vereinigtes Königreich</option>
                                    <option value="US">USA</option>
                                </select>
                            </label>
                        </div>

                        <button
                            type="button"
                            className="forum-button-secondary mt-6"
                            disabled={!user || saving}
                            onClick={saveProfile}
                        >
                            <FaFloppyDisk /> Rechnungsprofil speichern
                        </button>
                        {message && <p className="mt-4 text-sm text-zinc-400">{message}</p>}

                        <div className="mt-8 space-y-3 border-t border-white/[.06] pt-7">
                            <Consent checked={termsAccepted} onChange={setTermsAccepted}>
                                Ich akzeptiere die{' '}
                                <Link className="text-orange-300" to="/terms">
                                    AGB
                                </Link>{' '}
                                und habe die Widerrufsbelehrung gelesen.
                            </Consent>
                            <Consent checked={digitalContentConsent} onChange={setDigitalContentConsent}>
                                Ich stimme ausdrücklich zu, dass vor Ablauf der Widerrufsfrist mit der Bereitstellung
                                der digitalen Inhalte begonnen wird, und bestätige, dass ich dadurch mit Beginn der
                                Ausführung mein Widerrufsrecht verliere.
                            </Consent>
                        </div>
                    </form>

                    <aside className="forum-panel rounded-[28px] p-4 sm:p-6 lg:sticky lg:top-28">
                        <p className="eyebrow">BESTELLÜBERSICHT</p>
                        <div className="mt-5 space-y-4">
                            {lines.map((line) => (
                                <div className="flex justify-between gap-4 text-sm" key={line.productId}>
                                    <span className="text-zinc-400">
                                        {line.quantity}× {line.product.name}
                                    </span>
                                    <b>
                                        {formatStorePrice(
                                            line.product.priceCents * line.quantity,
                                            line.product.currency
                                        )}
                                    </b>
                                </div>
                            ))}
                        </div>
                        {lines.length === 0 && !state.loading && (
                            <p className="mt-5 text-sm text-zinc-500">Dein Warenkorb ist leer.</p>
                        )}
                        <div className="mt-6 flex items-center justify-between border-t border-white/[.07] pt-5">
                            <b>Gesamtsumme</b>
                            <b className="font-display text-3xl">{formatStorePrice(total, state.config?.currency)}</b>
                        </div>
                        {state.config?.paymentMethods?.length > 0 && (
                            <div className="mt-5">
                                <span className="forum-label">Zahlungsmethode</span>
                                <div className="mt-2 grid gap-2">
                                    {state.config.paymentMethods.map((method) => (
                                        <button
                                            key={method.id}
                                            type="button"
                                            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition ${
                                                selectedMethodId === method.id
                                                    ? 'border-orange-400/45 bg-orange-500/10 text-white'
                                                    : 'border-white/[.07] bg-black/15 text-zinc-400 hover:border-white/15'
                                            }`}
                                            onClick={() => setSelectedMethodId(method.id)}
                                        >
                                            <span>{method.displayName}</span>
                                            <span className="text-[10px] uppercase tracking-wider text-zinc-600">
                                                {method.provider}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                        <p className="mt-3 text-[11px] leading-5 text-zinc-600">
                            Endpreis. Die konkrete steuerliche Aufschlüsselung wird vor Aktivierung des Bezahlvorgangs
                            konfiguriert.
                        </p>
                        {!state.config?.checkoutEnabled && (
                            <div className="mt-5 flex gap-3 rounded-2xl border border-amber-400/15 bg-amber-400/[.055] p-4 text-xs leading-5 text-amber-100/70">
                                <FaCircleInfo className="mt-0.5 shrink-0" /> Zahlung ist derzeit bewusst deaktiviert.
                                Dein Rechnungsprofil kannst du bereits speichern.
                            </div>
                        )}
                        <button
                            className="forum-button-primary mt-5 w-full whitespace-normal"
                            disabled={
                                !user ||
                                saving || needsReview ||
                                lines.length === 0 ||
                                !termsAccepted ||
                                !digitalContentConsent ||
                                !selectedMethodId ||
                                !state.config?.checkoutEnabled
                            }
                        >
                            <FaCreditCard /> {saving ? 'Wird vorbereitet …' : 'Zahlungspflichtig bestellen'}
                        </button>
                        <p className="mt-4 flex items-center justify-center gap-2 text-[10px] text-zinc-600">
                            <FaLock /> Preise werden serverseitig erneut berechnet
                        </p>
                    </aside>
                </div>
            </div>
        </main>
    );
}

function Field({ label, value, onChange, type = 'text', required = false }) {
    return (
        <label className="forum-label">
            {label}
            <input
                className="forum-input"
                type={type}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                required={required}
            />
        </label>
    );
}

function Consent({ checked, onChange, children }) {
    return (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/[.06] bg-black/10 p-4 text-xs leading-6 text-zinc-400">
            <input
                className="mt-1 accent-orange-500"
                type="checkbox"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
            />{' '}
            <span>{children}</span>
        </label>
    );
}
