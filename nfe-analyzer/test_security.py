from io import BytesIO
import unittest
from zipfile import ZipFile

from app.nfe_parser import (
    BatchInspectionError,
    SingleNfeParseError,
    parse_nfe_zip,
    parse_single_nfe,
)

XML = b'<NFe><infNFe><ide><nNF>1</nNF></ide></infNFe></NFe>'


def sample():
    stream = BytesIO()
    with ZipFile(stream, "w") as archive:
        for i in range(2):
            archive.writestr(f"{i}.xml", XML)
    return stream


class Documents(unittest.TestCase):
    def test_synthetic(self):
        self.assertEqual(parse_single_nfe(XML)["documentType"], "NFE")
        self.assertTrue(parse_nfe_zip(sample()))

    def test_malformed(self):
        for value in (b"", b"<xml", b'<!DOCTYPE doc [<!ENTITY item SYSTEM "urn:invalid">]><doc>&item;</doc>'):
            with self.assertRaises(SingleNfeParseError):
                parse_single_nfe(value)

    def test_limits(self):
        with self.assertRaises(BatchInspectionError):
            parse_nfe_zip(BytesIO(b"invalid"))
        with self.assertRaises(BatchInspectionError):
            parse_nfe_zip(sample(), max_xml_files=1)
        with self.assertRaises(BatchInspectionError):
            parse_nfe_zip(sample(), max_uncompressed_bytes=10)
