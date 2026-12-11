// Plans (grille A, D-043) and the person's current plan and space used.
// - Google Play and iOS builds: payment happens on the web portal only (store rules do not allow a card checkout for
//   digital plans inside the app), so the app shows the plans and the current state, without a purchase button.
// - Amazon build (-PbesoinavocatStore=amazon): Membre and Premium are bought with Amazon's in-app purchase, at the
//   prices Amazon returns (site +30 %, owner's choice of 1 December 2026), with the same 14 free days. Nothing in that
//   build points to another way to pay.
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Badge, Button, Card, ErrorNote, Eyebrow, Loading, Notice, ProgressBar, Screen, success } from '../components/ui';
import { Icon } from '../components/Icon';
import { api } from '../lib/api';
import { useData } from '../lib/useData';
import { useSession } from '../lib/session';
import { bytes, formatDate, money } from '../lib/format';
import { colors, fonts, type } from '../lib/theme';
import { intervalLabel, liveSubscription, offeredTerms } from '../lib/amazon';
import { amazonProducts, buyOnAmazon, isAmazonBuild, syncAmazon } from '../lib/amazonStore';
import type { AmazonProduct } from '../../modules/amazon-iap';

export default function Plans() {
  const { isLawyer } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const { data, error, loading, refreshing, refresh, reload } = useData(async () => {
    // Version Amazon : les achats Amazon en attente sont d'abord vérifiés, pour que « Mon forfait » soit à jour.
    const amazon = isAmazonBuild && !isLawyer
      ? await Promise.all([api.capabilities().catch(() => null), amazonProducts().catch(() => [] as AmazonProduct[]), syncAmazon(false).catch(() => null)])
      : null;
    const [pricing, billing] = await Promise.all([api.pricing(), api.billing().catch(() => null)]);
    return { pricing, billing, amazonOpen: Boolean(amazon?.[0]?.billing?.amazon), products: amazon?.[1] ?? [] };
  }, [isLawyer]);
  if (loading) return <Loading />;
  const current = data?.billing?.plan?.id ?? 'free';
  const live = liveSubscription(data?.billing?.subscriptions);
  const amazon = isAmazonBuild && !isLawyer;
  const canBuy = amazon && Boolean(data?.amazonOpen) && !live;

  const buy = async (sku: string) => {
    setBusy(sku);
    try {
      const result = await buyOnAmazon(sku);
      if (result.ok) success();
      if (result.message) Alert.alert(result.ok ? 'Forfait activé' : 'Achat Amazon', result.message);
      else if (result.ok) Alert.alert('Forfait activé', 'Votre forfait est actif. Vos 14 jours gratuits commencent aujourd’hui.');
    } catch {
      Alert.alert('Achat Amazon', 'L’achat n’a pas abouti. Aucun montant n’a été facturé.');
    } finally {
      setBusy(null);
      reload();
    }
  };
  const restore = async () => {
    setBusy('restore');
    try {
      const { verified, error: problem } = await syncAmazon(true);
      if (verified > 0) { success(); Alert.alert('Achats restaurés', 'Votre abonnement Amazon est rattaché à votre espace.'); }
      else Alert.alert('Restaurer mes achats', problem?.message ?? 'Aucun abonnement BesoinAvocat actif sur ce compte Amazon.');
    } catch {
      Alert.alert('Restaurer mes achats', 'Amazon n’a pas répondu. Réessayez dans un instant.');
    } finally {
      setBusy(null);
      reload();
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      {error ? <ErrorNote message={error} onRetry={refresh} /> : null}
      {data?.billing?.billed && data.billing.usage ? (
        <Card accent style={{ marginBottom: 22 }}>
          <Eyebrow>Mon forfait</Eyebrow>
          <Text style={type.title}>{data.billing.plan?.label}</Text>
          {data.billing.trial?.active && data.billing.trial.endsAt ? <Text style={[type.small, { marginTop: 4 }]}>Essai gratuit jusqu’au {formatDate(data.billing.trial.endsAt)}</Text> : null}
          <View style={{ marginTop: 14 }}>
            <ProgressBar ratio={data.billing.usage.percent / 100} />
            <Text style={[type.small, { marginTop: 8 }]}>{bytes(data.billing.usage.bytes)} utilisés sur {bytes(data.billing.usage.quotaBytes)} · {data.billing.usage.cases} dossier{data.billing.usage.cases > 1 ? 's' : ''}{data.billing.usage.maxCases ? ` sur ${data.billing.usage.maxCases}` : ''}</Text>
          </View>
        </Card>
      ) : null}

      {!isLawyer ? (
        <>
          <Eyebrow>Forfaits clients</Eyebrow>
          {data?.pricing.client.plans.map(p => {
            const terms = amazon ? offeredTerms(p.id, data.products) : [];
            return (
              <Card key={p.id} style={{ marginBottom: 14, ...(p.id === current ? { borderColor: colors.wine, borderWidth: 1.5 } : {}) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[type.title, { fontSize: 24 }]}>{p.label}</Text>
                    <Text style={[type.small, { marginTop: 2 }]}>{p.tagline}</Text>
                  </View>
                  {p.id === current ? <Badge label="Actuel" tone="wine" /> : null}
                </View>
                {amazon ? (
                  <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.ink, marginTop: 14 }}>
                    {!p.prices.month && !p.prices.year ? 'Gratuit' : terms.length ? `${terms[terms.length - 1].price}` : ''}
                    {terms.length ? <Text style={[type.small, { fontFamily: fonts.regular }]}> {intervalLabel(terms[terms.length - 1].interval)}</Text> : null}
                  </Text>
                ) : (
                  <Text style={{ fontFamily: fonts.bold, fontSize: 22, color: colors.ink, marginTop: 14 }}>
                    {p.prices.month ? `${money(p.prices.month)}` : 'Gratuit'}
                    {p.prices.month ? <Text style={[type.small, { fontFamily: fonts.regular }]}> / mois{p.prices.year ? ` · ou ${money(p.prices.year)} / an` : ''}</Text> : null}
                  </Text>
                )}
                <View style={{ marginTop: 12, gap: 8 }}>
                  {p.features.map(f => (
                    <View key={f} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                      <Icon name="check" size={16} color={colors.green} strokeWidth={2.4} />
                      <Text style={[type.small, { color: colors.ink2, flex: 1 }]}>{f}</Text>
                    </View>
                  ))}
                </View>
                {canBuy && terms.length ? (
                  <View style={{ marginTop: 16, gap: 10 }}>
                    {terms.map((t, i) => (
                      <Button key={t.sku} small variant={i === 0 ? 'primary' : 'secondary'} loading={busy === t.sku} disabled={Boolean(busy) && busy !== t.sku}
                        title={`14 jours gratuits, puis ${t.price} ${intervalLabel(t.interval)}`} onPress={() => buy(t.sku)} />
                    ))}
                  </View>
                ) : null}
              </Card>
            );
          })}
          {amazon ? (
            <Text style={[type.small, { marginBottom: 16, fontSize: 12 }]}>Abonnements facturés par Amazon, renouvelés automatiquement à chaque période. Essai gratuit de {data?.pricing.trialDays ?? 14} jours : rien n’est facturé si vous annulez avant la fin de l’essai.</Text>
          ) : (
            <Text style={[type.small, { marginBottom: 16, fontSize: 12 }]}>Prix en dollars canadiens, taxes en sus. Essai gratuit de {data?.pricing.trialDays ?? 14} jours sur les forfaits payants.</Text>
          )}
        </>
      ) : null}

      {amazon ? (
        <>
          {!data?.amazonOpen ? <Notice icon="clock">L’achat des forfaits par Amazon ouvre très bientôt dans l’application. Le forfait Découverte reste gratuit en attendant.</Notice> : null}
          {live?.store === 'amazon' ? <Notice icon="shield">Votre abonnement est géré par Amazon. Pour le changer ou l’annuler, ouvrez l’Amazon Appstore, puis Vos applis et Abonnements.</Notice> : null}
          {live?.store === 'web' ? <Notice icon="shield">Votre forfait est déjà actif sur votre compte BesoinAvocat.</Notice> : null}
          {data?.amazonOpen ? <Button title="Restaurer mes achats" variant="ghost" icon="download" loading={busy === 'restore'} disabled={Boolean(busy) && busy !== 'restore'} onPress={restore} style={{ marginTop: 8 }} /> : null}
        </>
      ) : isAmazonBuild ? null : (
        <Notice icon="globe">Pour changer de forfait ou gérer votre paiement, connectez-vous au portail BesoinAvocat depuis un navigateur. Votre forfait s’applique aussitôt dans l’application.</Notice>
      )}
    </Screen>
  );
}
