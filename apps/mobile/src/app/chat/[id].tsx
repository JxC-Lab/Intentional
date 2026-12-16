import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useConversations, useFriends, useMessages, useSendMessage } from '@/api/hooks'
import type { ChatMessage } from '@/api/types'
import { PlusIcon, SendIcon } from '@/components/icons'
import { Avatar, BackButton, Loading, Tap, TopBar } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { strings, t } from '@/i18n'

/** Conversation (mock-only). The tab bar is hidden here, as in the mockups. */
export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const s = useStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const conversations = useConversations()
  const friends = useFriends()
  const messages = useMessages(id)
  const send = useSendMessage(id)
  const [draft, setDraft] = useState('')
  const list = useRef<FlatList<ChatMessage>>(null)
  const conversation = conversations.data?.find(c => c.id === id)
  const circle = friends.data?.find(f => f.display_name === conversation?.title)?.circle
  const unreadElsewhere = (conversations.data ?? []).filter(c => c.id !== id).reduce((n, c) => n + c.unread, 0)

  const submit = () => {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    send.mutate(text)
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar style={{ gap: 12 }}>
        <BackButton onPress={() => router.back()} label={unreadElsewhere ? String(unreadElsewhere) : undefined} />
        <Avatar uri={conversation?.image_url} name={conversation?.title} size={38} />
        <View style={{ flexShrink: 1 }}>
          <Txt size={15} weight="700" numberOfLines={1} accessibilityRole="header">{conversation?.title}</Txt>
          {circle ? <Txt size={11} color="accent">{t(strings.home.circle, { circle: strings.circles[circle].toLowerCase() })}</Txt> : null}
        </View>
      </TopBar>
      {!messages.data ? <Loading /> : (
        <FlatList
          ref={list}
          data={messages.data}
          keyExtractor={m => m.id}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingVertical: 16, paddingHorizontal: 14, gap: 10 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={({ item: m }) => (
            <View style={[s.bubble, m.from_me ? s.mine : s.theirs]}>
              <Txt size={12.5} color={m.from_me ? 'onAccent' : 'text'}>{m.text}</Txt>
            </View>
          )}
        />
      )}
      <View style={[s.composer, { paddingBottom: Math.max(12, insets.bottom) }]}>
        <View accessible={false}><PlusIcon color={colors.accent} /></View>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submit}
          returnKeyType="send"
          placeholder={strings.chat.placeholder}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={strings.chat.placeholder}
          style={s.input}
        />
        <Tap onPress={submit} accessibilityLabel={strings.chat.send} disabled={!draft.trim()} style={[s.send, !draft.trim() && { opacity: 0.5 }]}>
          <SendIcon size={16} color={colors.onAccent} />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  )
}

const useStyles = createStyles(c => ({
  bubble: { maxWidth: '75%', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18 },
  mine: { alignSelf: 'flex-end', backgroundColor: c.accent, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: c.surface, borderBottomLeftRadius: 4 },
  composer: { backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.cardBorder, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingHorizontal: 14 },
  input: { flex: 1, backgroundColor: c.surfaceInset, borderRadius: 18, height: 36, paddingHorizontal: 16, fontFamily: 'Montserrat_500Medium', fontSize: 13, color: c.text },
  send: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' },
}))
