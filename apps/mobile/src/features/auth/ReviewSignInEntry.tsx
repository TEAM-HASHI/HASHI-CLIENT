import { useEffect, useRef, useState } from 'react'
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'

import { AppText } from '../../shared/AppText'
import { ReviewCredentialsRejected } from './appAuthApi'
import { ReviewSessionAlreadyPresent } from './appAuthSession'
import { nativeAppAuth } from './nativeAppAuth'
import { listenForReviewSignInLink } from './reviewSignInLink'

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro resolves static image assets.
const logo = require('../../../assets/navigation/hashi-logo.png')

export const ReviewSignInEntry = ({
  onSignedIn,
}: {
  onSignedIn: () => void
}) => {
  const [visible, setVisible] = useState(false)
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [focusedField, setFocusedField] = useState<'id' | 'password' | null>(
    null,
  )
  const pending = useRef(false)
  useEffect(
    () => listenForReviewSignInLink(Linking, () => setVisible(true)),
    [],
  )

  const close = () => {
    if (pending.current) return
    setFocusedField(null)
    setLoginId('')
    setPassword('')
    setError('')
    setVisible(false)
  }

  const submit = async () => {
    if (pending.current || !loginId.trim() || !password) return
    pending.current = true
    setSubmitting(true)
    setError('')
    try {
      if (!(await nativeAppAuth.loginForReview(loginId.trim(), password))) {
        setError('Review sign-in was interrupted. Try again.')
        return
      }
      setLoginId('')
      setFocusedField(null)
      setVisible(false)
      onSignedIn()
    } catch (cause) {
      setError(
        cause instanceof ReviewCredentialsRejected
          ? 'Incorrect review ID or password.'
          : cause instanceof ReviewSessionAlreadyPresent
            ? 'Sign out of the current HASHI account before using the review account.'
            : 'Could not sign in. Check your connection and try again.',
      )
    } finally {
      setPassword('')
      pending.current = false
      setSubmitting(false)
    }
  }

  const canSubmit = !submitting && !!loginId.trim() && !!password
  return (
    <Modal visible={visible} onRequestClose={close}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <View style={styles.heading}>
              <Image source={logo} resizeMode="contain" style={styles.logo} />
              <AppText
                variant="header1"
                accessibilityRole="header"
                style={styles.title}
              >
                App review sign-in
              </AppText>
            </View>
            <View style={styles.field}>
              <AppText variant="body4" style={styles.label}>
                Review ID
              </AppText>
              <TextInput
                accessibilityLabel="Review ID"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                editable={!submitting}
                value={loginId}
                onChangeText={setLoginId}
                onFocus={() => setFocusedField('id')}
                onBlur={() => setFocusedField(null)}
                style={[styles.input, focusedField === 'id' && styles.focused]}
              />
            </View>
            <View style={styles.field}>
              <AppText variant="body4" style={styles.label}>
                Password
              </AppText>
              <TextInput
                accessibilityLabel="Password"
                secureTextEntry
                autoComplete="off"
                editable={!submitting}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => void submit()}
                style={[
                  styles.input,
                  focusedField === 'password' && styles.focused,
                ]}
              />
            </View>
            {error ? (
              <AppText
                accessibilityRole="alert"
                variant="body4"
                style={styles.error}
              >
                {error}
              </AppText>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit, busy: submitting }}
              disabled={!canSubmit}
              onPress={() => void submit()}
              style={({ pressed }) => [
                styles.submit,
                !canSubmit ? styles.disabled : pressed && styles.pressed,
              ]}
            >
              <AppText variant="body4" style={styles.submitText}>
                {submitting ? 'Signing in…' : 'Sign in'}
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={close}
              disabled={submitting}
              style={styles.close}
            >
              <AppText variant="body4" style={styles.closeText}>
                Close
              </AppText>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#ffffff' },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 480,
    paddingHorizontal: 24,
    paddingVertical: 32,
    gap: 16,
  },
  heading: { alignItems: 'center', gap: 16, marginBottom: 12 },
  logo: { width: 110, height: 35 },
  title: { color: '#2d383d', textAlign: 'center' },
  field: { gap: 8 },
  label: { color: '#273033', fontWeight: '600' },
  input: {
    minHeight: 45,
    borderWidth: 1,
    borderColor: '#dcdde0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#273033',
    fontFamily: 'Pretendard Variable',
    fontSize: 16,
  },
  focused: { borderColor: '#6b8692' },
  error: { color: '#bf2e2e' },
  submit: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#2d383d',
  },
  disabled: { backgroundColor: '#4a5b63' },
  pressed: { backgroundColor: '#273033' },
  submitText: { color: '#ffffff', fontWeight: '600', textAlign: 'center' },
  close: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  closeText: { color: '#4a5b63', textAlign: 'center' },
})
