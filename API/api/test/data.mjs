import { Interpol2 } from '../models/Interpol.mjs';



const Criminel1=      {
        prenom: "FAISAL",
        nom: "MUHAMMED KUNJU",
        dateOfBirth: "1980-12-24T23:00:00.000Z",
        nationalite: "Inde",
        image: "https://ws-public.interpol.int/notices/v1/red/2026-13563/images/63824071",
        interpolId: "2026/13563",
        type: "criminel",
        paysCrime: "Guatemala",
        crimes: "Section 420 of Indian Penal Code- deals with Chetaing and dishonestly inducing delivery of property.",
        _id: "69baa8ac48d31363985961b4"
      }
const Criminel2={
        prenom: "SERGEI",
        nom: "MOISEEV",
        dateOfBirth: "1986-10-09T23:00:00.000Z",
        nationalite: "Russie",
        image: "https://ws-public.interpol.int/notices/v1/red/2026-15462/images/63830312",
        interpolId: "2026/15462",
        type: "criminel",
        paysCrime: "Norway",
        crimes: "Criminal act of kidnapping, attempted robbery and murder",
        _id: "69baa8ac48d31363985961b5"
      }

const Disparu1={
        prenom: "EMILIA JANETH",
        nom: "SALAS CRUZ",
        dateOfBirth: "2011-04-30T22:00:00.000Z",
        nationalite: "Mexique",
        image: "https://ws-public.interpol.int/notices/v1/yellow/2026-15006/images/63828568",
        interpolId: "2026/15006",
        type: "disparu",
        paysPassages: ["Mexique"],
        _id: "69baa8ac48d313639859621f"
      }

const Disparu2={
        prenom: "JASMIN MARITZA",
        nom: "ROMÁN",
        dateOfBirth: "2010-10-06T22:00:00.000Z",
        nationalite: "Guatemala",
        image: "https://ws-public.interpol.int/notices/v1/yellow/2026-14939/images/63848468",
        interpolId: "2026/14939",
        type: "disparu",
        paysPassages: [],
        _id: "69baa8ac48d3136398596220"
      }


const criminels=[Criminel1,Criminel2]
const disparus=[Disparu1,Disparu2]


export { criminels, disparus };
