"""L3 — invitations des personnes qui n'ont pas l'app : lien, page web publique, réponse sans
compte, puis rattachement au compte après installation."""
import html
import secrets
import uuid
from datetime import timedelta

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app import config, models, rate_limit, schemas, serialize
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError
from app.routers.auth import _client_ip
from app.routers.hangouts import get_mine, load, require_creator, require_status
from app.schemas import iso

router = APIRouter(tags=["L3 — invitations"])
public = APIRouter(tags=["L3 — invitations"])  # monté hors /api/v1 : /i/{token}


def _valid_link(db: Session, token: str) -> models.InviteLink:
    link = db.get(models.InviteLink, token)
    if link is None:
        raise ApiError(404, "invite_not_found", "Invitation introuvable")
    if link.expires_at <= models.utcnow() or link.hangout.status in ("cancelled",):
        raise ApiError(410, "invite_expired", "Cette invitation a expiré")
    return link


@router.post("/hangouts/{hangout_id}/invites", response_model=schemas.InviteLinkOut, status_code=201)
def create_invite(hangout_id: uuid.UUID, body: schemas.InviteCreate, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Ajoute une personne sans compte (affichée par son prénom, jamais par son numéro) et renvoie
    le lien à lui envoyer par SMS depuis le téléphone (partage natif)."""
    rate_limit.check(f"invites:create:{me.id}", limit=50, window_s=3600)
    h, _ = get_mine(db, hangout_id, me)
    require_creator(h, me, "inviter")
    require_status(h, "pending")
    if len(h.participants) >= models.MAX_INVITEES + 1:
        raise ApiError(422, "too_many_invitees", f"{models.MAX_INVITEES} invité·es au maximum")
    participant = models.HangoutParticipant(hangout_id=h.id, user_id=None, invite_label=body.label.strip(), status="invited")
    db.add(participant)
    db.flush()
    token = secrets.token_urlsafe(24)  # 192 bits (§10 : au moins 128)
    link = models.InviteLink(token=token, hangout_id=h.id, inviter_id=me.id, participant_id=participant.id,
                             expires_at=models.utcnow() + timedelta(days=config.INVITE_TTL_DAYS))
    db.add(link)
    db.commit()
    return {"token": token, "url": f"{config.PUBLIC_BASE_URL}/i/{token}", "expires_at": link.expires_at}


@router.post("/i/{token}/respond", status_code=204, response_class=Response)
def respond_without_account(token: str, body: schemas.Respond, request: Request, db: Session = Depends(get_db)):
    """Réponse depuis la page web, sans compte. Limité par adresse IP et par lien."""
    rate_limit.check(f"invites:respond:ip:{_client_ip(request)}", limit=30, window_s=3600)
    rate_limit.check(f"invites:respond:token:{token}", limit=10, window_s=3600)
    link = _valid_link(db, token)
    if link.used_at is not None:
        raise ApiError(409, "invite_claimed", "Cette invitation est déjà rattachée à un compte")
    link.participant.status = body.status
    link.participant.responded_at = models.utcnow()
    db.commit()


@router.post("/invites/claim", response_model=schemas.Hangout)
def claim(body: schemas.InviteClaim, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Après l'installation : la place réservée par le lien devient la mienne."""
    link = _valid_link(db, body.token)
    if link.used_at is not None:
        raise ApiError(410, "invite_expired", "Cette invitation a déjà été utilisée")
    h = link.hangout
    already = next((p for p in h.participants if p.user_id == me.id), None)
    if already is not None or h.creator_id == me.id:
        db.delete(link.participant)  # déjà dans le hangout : la place réservée est inutile
    else:
        link.participant.user_id = me.id
        link.participant.invite_label = None
    link.used_at = models.utcnow()
    db.commit()
    return serialize.hangout(load(db, h.id))


PAGE = """<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Intentional</title>
<style>
body{{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#F4F4F4;color:#111}}
main{{max-width:420px;margin:0 auto;padding:32px 20px}}
.logo{{color:#CB3616;font-weight:700;font-size:22px;letter-spacing:-.4px;text-align:center;margin-bottom:24px}}
.card{{background:#fff;border:1px solid #EDEAE7;border-radius:18px;padding:20px}}
h1{{font-size:20px;margin:0 0 6px}} p{{margin:4px 0;color:#3A3533}} .muted{{color:#6B6B6B;font-size:14px}}
.quote{{background:#F4F4F4;border-radius:14px;padding:10px 14px;margin-top:12px;color:#3A3533}}
.actions{{display:flex;gap:8px;margin-top:18px}} button{{flex:1;border:0;border-radius:14px;padding:12px;font:600 15px system-ui;cursor:pointer}}
.no{{background:#F1EFEC;color:#6B6B6B}} .yes{{background:#CB3616;color:#fff}}
.done{{background:#FDF3DC;color:#CB3616;border-radius:14px;padding:12px 14px;margin-top:18px;font-weight:700;display:none}}
a.app{{display:block;text-align:center;margin-top:20px;color:#CB3616;font-weight:600}}
</style></head><body><main>
<div class="logo">intentional</div>
<div class="card">
<p class="muted">{creator} t’invite</p>
<h1>{title}</h1>
<p>{when}</p>{place}{quote}
<div class="actions" id="actions">
<button class="no" onclick="answer('declined')">Indisponible</button>
<button class="yes" onclick="answer('accepted')">Accepter</button>
</div>
<div class="done" id="done" role="status" data-creator="{creator}"></div>
</div>
<a class="app" href="intentional://i/{token}">Ouvrir dans l’app Intentional</a>
</main>
<script>
async function answer(status) {{
  const r = await fetch('/api/v1/i/{token}/respond', {{method: 'POST', headers: {{'Content-Type': 'application/json'}}, body: JSON.stringify({{status}})}})
  const done = document.getElementById('done')
  done.style.display = 'block'
  if (r.ok) {{
    document.getElementById('actions').style.display = 'none'
    done.textContent = 'C’est noté, ' + done.dataset.creator + ' est prévenu·e' + (status === 'accepted' ? ' ✓' : '.')
  }} else done.textContent = 'Réponse impossible pour le moment.'
}}
</script></body></html>"""

GONE = """<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Invitation expirée · Intentional</title></head><body style="font-family:system-ui;background:#F4F4F4;text-align:center;padding:60px 20px">
<p style="color:#CB3616;font-weight:700;font-size:22px">intentional</p><p>Cette invitation n’est plus valable.</p></body></html>"""


@public.get("/i/{token}", response_class=HTMLResponse, include_in_schema=True)
def invite_page(token: str, request: Request, db: Session = Depends(get_db)):
    """Page publique de l'invitation : détails du hangout et réponse sans compte."""
    rate_limit.check(f"invites:page:{_client_ip(request)}", limit=120, window_s=3600)
    try:
        link = _valid_link(db, token)
    except ApiError as e:
        return HTMLResponse(GONE, status_code=404 if e.status == 404 else 410)
    h = link.hangout
    start = h.confirmed_start or h.search_from
    when = f"Le {iso(start)[:10]}" if start else "Date à définir ensemble"
    if h.confirmed_start:
        when = f"Le {iso(h.confirmed_start)[:16].replace('T', ' à ')} (UTC)"
    esc = html.escape
    return PAGE.format(
        title=esc(h.title), creator=esc(h.creator.display_name), when=esc(when), token=esc(token),
        place=f'<p class="muted">📍 {esc(h.place_name)}</p>' if h.place_name else "",
        quote=f'<div class="quote">« {esc(h.description)} »</div>' if h.description else "",
    )
