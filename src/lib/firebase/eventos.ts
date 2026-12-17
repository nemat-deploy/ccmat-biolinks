// src/lib/firebase/eventos.ts
import { 
  collection, 
  getDocs, 
  doc, 
  updateDoc, 
  arrayUnion,
  Timestamp,
  getDoc
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { db } from '@/lib/firebase';
import type { Evento, EventoSemId, Participante } from "@/types";
import { parseTimestamp } from '@/lib/utils';

export interface Inscrito {
  id: string;
  nome: string;
  email: string;
  attendances: Array<{
    timestamp: Date;
    registradoPor?: string;
    registradoEm?: Timestamp;
  }>;
}

export async function getInscritos(eventoId: string): Promise<Inscrito[]> {
  try {
    const inscritosCol = collection(db, 'eventos', eventoId, 'inscricoes');
    const snapshot = await getDocs(inscritosCol);
    
    return snapshot.docs.map(doc => {
      const data = doc.data();
      const attendancesRaw = data.attendances || [];

      return {
        id: doc.id,
        nome: data.nome || 'Nome não informado',
        email: data.email || 'Email não informado',
        attendances: attendancesRaw.map((a: any) => ({
          timestamp: a.timestamp?.toDate?.() || new Date(a.timestamp),
          registradoPor: a.registradoPor,
          registradoEm: a.registradoEm
        })),
        telefone: data.telefone || '', 
        institution: data.institution || '', 
        certificateIssued: Boolean(data.certificateIssued), 
        dataInscricao: data.dataInscricao ? data.dataInscricao.toDate() : null,
        enviou_atividade_final: Boolean(data.enviou_atividade_final) 
      };
    });
  } catch (error) {
    console.error("Erro ao buscar inscritos:", error);
    throw error;
  }
}

export async function marcarPresenca(
  eventoId: string, 
  inscritoId: string
): Promise<void> {
  const auth = getAuth();
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Usuário não autenticado");
  }

  const inscritoRef = doc(db, 'eventos', eventoId, 'inscricoes', inscritoId);
  const snap = await getDoc(inscritoRef);

  if (!snap.exists()) {
    throw new Error("Inscrito não encontrado");
  }

  const data = snap.data();
  const attendances: any[] = data.attendances || [];

  if (attendances.length > 0) {
    const ultima = attendances[attendances.length - 1];
    const ultimaHora = ultima.timestamp?.toDate?.() || new Date(ultima.timestamp);
    const agora = new Date();
    const diferencaHoras = (agora.getTime() - ultimaHora.getTime()) / (1000 * 60 * 60);

    if (process.env.NODE_ENV !== 'development' && diferencaHoras < 4) {
      throw new Error("Aguarde 4 horas antes de marcar novamente.");
    }
  }

  await updateDoc(inscritoRef, {
    attendances: arrayUnion({
      registradoPor: user.email,
      timestamp: Timestamp.now(),
      registradoEm: Timestamp.now()
    })
  });
}

export async function getEventos(): Promise<Evento[]> {
  const eventosCol = collection(db, 'eventos');
  const snapshot = await getDocs(eventosCol);
  
  return snapshot.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      name: data.name,
      description: data.description || '',
      imageUrl: data.imageUrl || '',
      contactEmail: data.contactEmail || '',
      contactPhone: data.contactPhone || '',
      registrationsCount: data.registrationsCount || 0,
      status: data.status || 'aberto',
      startDate: data.startDate?.toDate(),
      endDate: data.endDate?.toDate(),
      registrationDeadLine: data.registrationDeadLine?.toDate(),
      maxParticipants: data.maxParticipants,
      minAttendancePercentForCertificate: data.minAttendancePercentForCertificate,
      totalSessoes: data.totalSessoes ?? 0,
      sessions: data.sessions ?? [],
      createdBy: data.createdBy,
      admins: data.admins || [],
      certificateBgUrl: data.certificateBgUrl || '',
      cargaHoraria: data.cargaHoraria || 0,
      certificateText: data.certificateText || '',
      certificateTextMonitor: data.certificateTextMonitor || '',
      certificateTextMinistrante: data.certificateTextMinistrante || '',
      certificateTextOrganizador: data.certificateTextOrganizador || '',
      liberarCertificados: data.liberarCertificados === true,
    };
  });
}

export async function getEvento(id: string): Promise<Evento | null> {
  const docRef = doc(db, 'eventos', id);
  const snap = await getDoc(docRef);

  if (!snap.exists()) return null;

  const data = snap.data();

  return {
    id: snap.id,
    name: data.name || '',
    description: data.description || '',
    imageUrl: data.imageUrl || '',
    contactEmail: data.contactEmail || '', // ✅ CORREÇÃO
    contactPhone: data.contactPhone || '', // ✅ CORREÇÃO
    registrationsCount: data.registrationsCount || 0,
    status: data.status || 'aberto',
    startDate: data.startDate?.toDate?.() ?? null,
    endDate: data.endDate?.toDate?.() ?? null,
    registrationDeadLine: data.registrationDeadLine?.toDate?.() ?? null,
    maxParticipants: data.maxParticipants || 0,
    totalSessoes: data.totalSessoes || 0,
    minAttendancePercentForCertificate: data.minAttendancePercentForCertificate || 0,
    requer_atividade_final: data.requer_atividade_final === true,
    createdBy: data.createdBy || null,
    admins: data.admins || [],
    certificateBgUrl: data.certificateBgUrl || '',
    cargaHoraria: data.cargaHoraria || 0,
    certificateText: data.certificateText || '',
    certificateTextMonitor: data.certificateTextMonitor || '',
    certificateTextMinistrante: data.certificateTextMinistrante || '',
    certificateTextOrganizador: data.certificateTextOrganizador || '',
    liberarCertificados: data.liberarCertificados === true,
  };
}

export function buildEventoSemId(params: Partial<Evento>): EventoSemId {
  return {
    name: params.name ?? "",
    description: params.description ?? "",
    imageUrl: params.imageUrl ?? "",
    contactEmail: params.contactEmail ?? "",
    contactPhone: params.contactPhone ?? "",
    startDate: params.startDate ?? null,
    endDate: params.endDate ?? null,
    registrationDeadLine: params.registrationDeadLine ?? null,
    maxParticipants: params.maxParticipants ?? 0,
    totalSessoes: params.totalSessoes,
    minAttendancePercentForCertificate: params.minAttendancePercentForCertificate ?? 60,
    status: params.status ?? "aberto",
    registrationsCount: params.registrationsCount ?? 0,
    sessions: params.sessions ?? [],
    createdBy: params.createdBy,
    admins: params.admins,
  };
}

/**
 * Busca participantes com o campo 'enviou_atividade_final' para uso específico na tela de administração
 */
export async function getInscritosComAtividadeFinal(eventoId: string): Promise<Participante[]> {
  try {
    const inscricoesRef = collection(db, 'eventos', eventoId, 'inscricoes');
    const snapshot = await getDocs(inscricoesRef);

    return snapshot.docs.map(docSnap => {
      const data = docSnap.data();

      return {
        id: docSnap.id,
        nome: data.nome || '',
        email: data.email || '',
        telefone: data.telefone || '',
        institution: data.institution || '',
        dataInscricao: parseTimestamp(data.dataInscricao),
        attendances: data.attendances || [],
        certificateIssued: Boolean(data.certificateIssued),
        enviou_atividade_final: Boolean(data.enviou_atividade_final)
      };
    });
  } catch (error) {
    console.error("Erro ao buscar inscritos:", error);
    throw error;
  }
}

export async function removerUltimaPresenca(
  eventoId: string,
  inscritoId: string
): Promise<void> {
  const inscritoRef = doc(db, 'eventos', eventoId, 'inscricoes', inscritoId);
  const snap = await getDoc(inscritoRef);

  if (!snap.exists()) {
    throw new Error("Inscrito não encontrado");
  }

  const data = snap.data();
  const attendances: any[] = data.attendances || [];

  if (attendances.length === 0) {
    throw new Error("Não há presenças para remover.");
  }

  // Remove o último item do array
  attendances.pop();

  // Atualiza o Firestore com o array reduzido
  await updateDoc(inscritoRef, {
    attendances: attendances
  });
}